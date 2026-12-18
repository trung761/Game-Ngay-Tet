-- =====================================================================
-- Bảo mật kênh Realtime.
-- Mỗi phòng dùng kênh "room:MÃ" cho presence (ai đang online, "… đang quay").
-- Trước đây kênh công khai: ai đoán được mã phòng cũng vào được, giả làm người
-- đang online hoặc gửi chữ giả. Giờ kênh là private, chỉ thành viên phòng mới
-- vào được, và chỉ được gửi presence (không gửi broadcast tuỳ ý).
--
-- Sau khi chạy file này, vào Supabase → Realtime → Settings và TẮT
-- "Allow public access" để mọi kênh đều bắt buộc kiểm tra quyền.
-- Chạy lại nhiều lần cũng không sao.
-- =====================================================================

create or replace function public.is_room_member_by_code(p_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.room_players rp
    join public.rooms r on r.id = rp.room_id
    where r.code = p_code and rp.user_id = auth.uid()
  );
$$;
revoke all on function public.is_room_member_by_code(text) from public, anon;
grant execute on function public.is_room_member_by_code(text) to authenticated;

-- realtime.messages đã bật RLS sẵn (Supabase quản lý bảng này, không cần và không được ALTER).

-- Vào kênh và nhận tin: chỉ thành viên của đúng phòng đó.
drop policy if exists "room members join room channel" on realtime.messages;
create policy "room members join room channel"
  on realtime.messages for select
  to authenticated
  using (
    realtime.topic() like 'room:%'
    and public.is_room_member_by_code(substr(realtime.topic(), 6))
  );

-- Gửi: chỉ presence, chỉ thành viên phòng.
drop policy if exists "room members send presence" on realtime.messages;
create policy "room members send presence"
  on realtime.messages for insert
  to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and realtime.topic() like 'room:%'
    and public.is_room_member_by_code(substr(realtime.topic(), 6))
  );
