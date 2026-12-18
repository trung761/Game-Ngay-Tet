import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

const SECRET_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";

export const SERVER_ONLINE_ENABLED = Boolean(SUPABASE_URL && SECRET_KEY);

let admin: SupabaseClient | null = null;

/** Client có quyền ghi (bỏ qua RLS). Chỉ dùng trong Route Handlers trên server. */
export function supabaseAdmin(): SupabaseClient {
  if (!SERVER_ONLINE_ENABLED) throw new Error("Server chưa cài đặt Supabase");
  if (!admin) admin = createClient(SUPABASE_URL, SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
