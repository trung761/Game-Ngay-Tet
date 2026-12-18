/** Cấu hình công khai, dùng được ở cả trình duyệt lẫn server. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

/** Đã cài đặt chế độ online chưa (đủ biến môi trường công khai). */
export const ONLINE_ENABLED = Boolean(SUPABASE_URL && SUPABASE_PUBLIC_KEY);
