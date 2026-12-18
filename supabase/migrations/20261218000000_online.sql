-- =====================================================================
-- Chế độ chơi online: phòng, người chơi, nhật ký và dữ liệu riêng từng trò.
-- Nguyên tắc: máy người chơi CHỈ ĐỌC (RLS, chỉ phòng mình đang ở).
-- Mọi thao tác ghi đi qua API trên Vercel bằng service key (bỏ qua RLS).
-- =====================================================================


-- ---------------------------------------------------------------------
-- Phần dùng chung
-- ---------------------------------------------------------------------

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  -- 5 ký tự, bỏ các ký tự dễ nhầm (0/O, 1/I/L)
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{5}$'),
  host_id uuid not null,
  mode text not null check (mode in ('score', 'wheel', 'fortune')),
  -- Luật chơi của trò (bảng điểm, tác động, tuỳ chọn...)
  settings jsonb not null default '{}'::jsonb,
  -- Trạng thái lượt chơi (lượt của ai, chiều quay...)
  state jsonb not null default '{}'::jsonb,
  -- Tăng mỗi lần đổi trạng thái; API cập nhật kèm điều kiện version = số cũ để chống bấm cùng lúc.
  version integer not null default 0,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 days'
);
create index rooms_expires_at_idx on public.rooms (expires_at);

create table public.room_players (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  name text not null check (char_length(name) between 1 and 20),
  seat integer not null,
  color text not null,
  joined_at timestamptz not null default now(),
  -- Nhịp "còn sống" do máy gửi lên định kỳ; dùng cho chuyển chủ phòng.
  last_seen_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat)
);
create index room_players_user_idx on public.room_players (user_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  undone boolean not null default false
);
create index events_room_idx on public.events (room_id, created_at desc);

-- Giới hạn tần suất (tạo phòng, vào phòng) trên mỗi danh tính.
create table public.rate_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index rate_limits_idx on public.rate_limits (user_id, action, created_at desc);

-- ---------------------------------------------------------------------
-- Tính điểm
-- ---------------------------------------------------------------------

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  round_no integer not null,
  -- user_id -> hạng
  ranks jsonb not null,
  -- { rankPoints: number[], impacts: [...] }
  effects jsonb not null default '{}'::jsonb,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, round_no)
);

-- ---------------------------------------------------------------------
-- Vòng Quay Lì Xì
-- ---------------------------------------------------------------------

create table public.wheel_spins (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  spin_no integer not null,
  player_id uuid not null,
  -- NULL cho tới khi người quay xé bao. Thẻ thật nằm ở wheel_secrets (không ai đọc được).
  card_id text,
  slot_index integer not null check (slot_index between 0 and 7),
  status text not null check (status in ('spinning', 'opened', 'resolved')),
  started_at timestamptz not null,
  duration_ms integer not null,
  -- { stage, timerStartAt, note, ops, prevState, ... }
  outcome jsonb not null default '{}'::jsonb,
  undone boolean not null default false,
  created_at timestamptz not null default now(),
  unique (room_id, spin_no)
);

-- Thẻ đã bốc nhưng chưa mở. Bật RLS và KHÔNG có policy: chỉ service key đọc được,
-- và không đưa vào Realtime, nên không máy nào biết trước trong bao có gì.
create table public.wheel_secrets (
  spin_id uuid primary key references public.wheel_spins (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  card_id text not null
);

-- Bảo vật đang giữ (card_id: s1 Kim bài, s2 Bùa nhân đôi, s3 Chuyển hoạ).
create table public.wheel_items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  card_id text not null,
  spin_id uuid references public.wheel_spins (id) on delete set null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index wheel_items_room_idx on public.wheel_items (room_id, player_id);

-- Phiếu chấm thử thách 👍 / 👎, mỗi người một phiếu cho mỗi lượt.
create table public.wheel_votes (
  spin_id uuid not null references public.wheel_spins (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  vote smallint not null check (vote in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (spin_id, user_id)
);

-- ---------------------------------------------------------------------
-- Bốc Thăm Đầu Năm
-- ---------------------------------------------------------------------

create table public.fortunes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  fortune_id text not null,
  is_redraw boolean not null default false,
  created_at timestamptz not null default now(),
  -- Mỗi người tối đa 1 quẻ chính và 1 quẻ xin lại.
  unique (room_id, player_id, is_redraw)
);

-- ---------------------------------------------------------------------
-- Row Level Security: chỉ đọc, chỉ phòng mình đang ở
-- ---------------------------------------------------------------------

-- SECURITY DEFINER để policy của room_players không tự gọi lại chính nó (đệ quy).
create or replace function public.is_room_member(rid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.room_players
    where room_id = rid and user_id = auth.uid()
  );
$$;
revoke all on function public.is_room_member(uuid) from public;
grant execute on function public.is_room_member(uuid) to authenticated;

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.events enable row level security;
alter table public.rate_limits enable row level security;
alter table public.rounds enable row level security;
alter table public.wheel_spins enable row level security;
alter table public.wheel_secrets enable row level security;
alter table public.wheel_items enable row level security;
alter table public.wheel_votes enable row level security;
alter table public.fortunes enable row level security;

create policy "members read room" on public.rooms
  for select to authenticated using (public.is_room_member(id));
create policy "members read players" on public.room_players
  for select to authenticated using (public.is_room_member(room_id));
create policy "members read events" on public.events
  for select to authenticated using (public.is_room_member(room_id));
create policy "members read rounds" on public.rounds
  for select to authenticated using (public.is_room_member(room_id));
create policy "members read spins" on public.wheel_spins
  for select to authenticated using (public.is_room_member(room_id));
create policy "members read items" on public.wheel_items
  for select to authenticated using (public.is_room_member(room_id));
create policy "members read votes" on public.wheel_votes
  for select to authenticated using (public.is_room_member(room_id));
create policy "members read fortunes" on public.fortunes
  for select to authenticated using (public.is_room_member(room_id));
-- rate_limits và wheel_secrets: không có policy nào => máy người chơi không đọc được.

-- Không cấp quyền ghi cho người chơi (kể cả khi có ai lỡ thêm policy ghi sau này).
revoke insert, update, delete, truncate on
  public.rooms, public.room_players, public.events, public.rate_limits, public.rounds,
  public.wheel_spins, public.wheel_secrets, public.wheel_items, public.wheel_votes, public.fortunes
  from anon, authenticated;
revoke all on public.wheel_secrets, public.rate_limits from anon, authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- Mọi thao tác ghi đều đi qua apply_room_action và luôn tăng rooms.version,
-- nên các máy chỉ cần nghe thay đổi của đúng một dòng trong bảng rooms (RLS lọc theo phòng),
-- rồi đọc lại toàn bộ trạng thái. Ít tin nhắn hơn so với nghe từng bảng.
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table public.rooms;

-- ---------------------------------------------------------------------
-- Ghi dữ liệu: một giao dịch duy nhất cho mỗi thao tác
-- ---------------------------------------------------------------------

-- p_expected: NULL = không cần khớp version; số = chỉ ghi khi rooms.version đúng bằng số đó.
-- p_room_patch: { state?, settings?, host_id?, delete_room? }
-- p_writes: mảng { table, op: insert|upsert|update|delete, values?, match?, conflict? }
-- Mọi dòng bị ghi luôn bị ép thuộc đúng phòng p_room.
-- Trả về version mới, hoặc NULL nếu version không khớp (đã có người khác cập nhật).
create or replace function public.apply_room_action(
  p_room uuid,
  p_expected integer,
  p_room_patch jsonb,
  p_writes jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v integer;
  w jsonb;
  tbl text;
  op text;
  vals jsonb;
  matcher jsonb;
  cols text;
  conds text;
  conflict_cols text;
  updates text;
  allowed constant text[] := array[
    'room_players', 'events', 'rounds', 'wheel_spins', 'wheel_secrets',
    'wheel_items', 'wheel_votes', 'fortunes'
  ];
begin
  p_room_patch := coalesce(p_room_patch, '{}'::jsonb);

  update public.rooms set
    version = version + 1,
    last_active_at = now(),
    expires_at = now() + interval '2 days',
    state = coalesce(p_room_patch -> 'state', state),
    settings = coalesce(p_room_patch -> 'settings', settings),
    host_id = coalesce((p_room_patch ->> 'host_id')::uuid, host_id)
  where id = p_room and (p_expected is null or version = p_expected)
  returning version into v;

  if v is null then
    return null;
  end if;

  for w in select value from jsonb_array_elements(coalesce(p_writes, '[]'::jsonb)) loop
    tbl := w ->> 'table';
    op := w ->> 'op';
    if not (tbl = any (allowed)) then
      raise exception 'Bảng không hợp lệ: %', tbl;
    end if;
    vals := coalesce(w -> 'values', '{}'::jsonb);
    matcher := coalesce(w -> 'match', '{}'::jsonb) || jsonb_build_object('room_id', p_room);

    if op in ('insert', 'upsert') then
      vals := vals || jsonb_build_object('room_id', p_room);
      select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(vals) k;
      if op = 'insert' then
        execute format(
          'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)',
          tbl, cols, cols, tbl
        ) using vals;
      else
        select string_agg(quote_ident(value), ', ') into conflict_cols
          from jsonb_array_elements_text(w -> 'conflict');
        select string_agg(format('%I = excluded.%I', k, k), ', ') into updates
          from jsonb_object_keys(vals) k
          where not (k in (select value from jsonb_array_elements_text(w -> 'conflict')));
        execute format(
          'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) on conflict (%s) do update set %s',
          tbl, cols, cols, tbl, conflict_cols, updates
        ) using vals;
      end if;

    elsif op = 'update' then
      select string_agg(format('%I = v.%I', k, k), ', ') into updates from jsonb_object_keys(vals) k;
      select string_agg(format('t.%I = m.%I', k, k), ' and ') into conds from jsonb_object_keys(matcher) k;
      execute format(
        'update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) v, jsonb_populate_record(null::public.%I, $2) m where %s',
        tbl, updates, tbl, tbl, conds
      ) using vals, matcher;

    elsif op = 'delete' then
      select string_agg(format('t.%I = m.%I', k, k), ' and ') into conds from jsonb_object_keys(matcher) k;
      execute format(
        'delete from public.%I t using jsonb_populate_record(null::public.%I, $1) m where %s',
        tbl, tbl, conds
      ) using matcher;

    else
      raise exception 'Thao tác không hợp lệ: %', op;
    end if;
  end loop;

  if coalesce((p_room_patch ->> 'delete_room')::boolean, false) then
    delete from public.rooms where id = p_room;
  end if;

  return v;
end;
$$;
revoke all on function public.apply_room_action(uuid, integer, jsonb, jsonb) from public, anon, authenticated;

-- Giới hạn tần suất: ghi nhận một lần thử và cho biết còn trong hạn mức không.
create or replace function public.hit_rate_limit(p_user uuid, p_action text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  select count(*) into n from public.rate_limits
   where user_id = p_user and action = p_action
     and created_at > now() - make_interval(secs => p_window_seconds);
  if n >= p_max then
    return false;
  end if;
  insert into public.rate_limits (user_id, action) values (p_user, p_action);
  return true;
end;
$$;
revoke all on function public.hit_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Dọn rác
-- ---------------------------------------------------------------------

create or replace function public.cleanup_expired_rooms()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  delete from public.rooms where expires_at < now();
  get diagnostics n = row_count;
  delete from public.rate_limits where created_at < now() - interval '1 day';
  return n;
end;
$$;
revoke all on function public.cleanup_expired_rooms() from public, anon, authenticated;
