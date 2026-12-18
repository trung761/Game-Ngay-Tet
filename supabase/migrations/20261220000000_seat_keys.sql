-- =====================================================================
-- Mã giữ chỗ + người tạo phòng.
-- 1. Mỗi người trong phòng có một "mã giữ chỗ" bí mật (chỉ lưu mã băm ở đây).
--    Đổi máy, đổi trình duyệt (vd. mở link trong Zalo rồi mở lại bằng Safari),
--    xoá lịch sử... thì nhập mã là lấy lại đúng chỗ cũ: tên, điểm, lượt, quẻ,
--    và cả quyền chủ phòng nếu đang là chủ.
-- 2. rooms.owner_id = người tạo phòng. Chủ phòng tạm vắng thì người khác nhận
--    làm chủ được, nhưng người tạo quay lại là lấy lại quyền ngay.
-- Chạy lại nhiều lần cũng không sao.
-- =====================================================================

alter table public.rooms add column if not exists owner_id uuid;
update public.rooms set owner_id = host_id where owner_id is null;

create table if not exists public.player_keys (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  key_hash text not null,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, key_hash)
);
-- Không policy nào => máy người chơi không đọc được (chỉ server dùng service key).
alter table public.player_keys enable row level security;
revoke all on public.player_keys from anon, authenticated;

-- Chuyển cả "chỗ ngồi" từ danh tính cũ sang danh tính mới, trong một giao dịch.
-- Mọi bảng có cột room_id: cột uuid nào bằng id cũ thì đổi sang id mới, cột jsonb
-- thì thay chuỗi id cũ (uuid ngẫu nhiên nên không thể trùng với dữ liệu khác).
-- Viết tổng quát nên trò mới thêm bảng mới cũng tự được xử lý.
create or replace function public.reclaim_seat(p_room uuid, p_key_hash text, p_new uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old uuid;
  r record;
  o text;
  n text;
begin
  select user_id into v_old from public.player_keys where room_id = p_room and key_hash = p_key_hash;
  -- Chỗ đã rời phòng / bị mời ra thì mã hết tác dụng.
  if v_old is null or not exists (select 1 from public.room_players where room_id = p_room and user_id = v_old) then
    return null;
  end if;
  if v_old = p_new then
    return v_old;
  end if;
  if exists (select 1 from public.room_players where room_id = p_room and user_id = p_new) then
    raise exception 'already_member';
  end if;
  o := v_old::text;
  n := p_new::text;

  for r in
    select c.table_name, c.column_name, c.data_type
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.data_type in ('uuid', 'jsonb')
      and c.column_name not in ('id', 'room_id')
      and exists (
        select 1 from information_schema.columns k
        where k.table_schema = 'public' and k.table_name = c.table_name and k.column_name = 'room_id'
      )
  loop
    if r.data_type = 'uuid' then
      execute format('update public.%I set %I = $1 where room_id = $2 and %I = $3', r.table_name, r.column_name, r.column_name)
        using p_new, p_room, v_old;
    else
      execute format(
        'update public.%I set %I = replace(%I::text, $1, $2)::jsonb where room_id = $3 and strpos(%I::text, $1) > 0',
        r.table_name, r.column_name, r.column_name, r.column_name
      ) using o, n, p_room;
    end if;
  end loop;

  update public.rooms set
    host_id = case when host_id = v_old then p_new else host_id end,
    owner_id = case when owner_id = v_old then p_new else owner_id end,
    state = replace(state::text, o, n)::jsonb,
    settings = replace(settings::text, o, n)::jsonb,
    version = version + 1,
    last_active_at = now(),
    expires_at = now() + interval '2 days'
  where id = p_room;

  update public.room_players set last_seen_at = now() where room_id = p_room and user_id = p_new;
  return v_old;
end;
$$;
revoke all on function public.reclaim_seat(uuid, text, uuid) from public, anon, authenticated;
