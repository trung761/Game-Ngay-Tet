"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ONLINE_ENABLED, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./config";

let client: SupabaseClient | null = null;

/** Client Supabase trên trình duyệt (chỉ đọc dữ liệu game; ghi đi qua API). */
export function supabaseBrowser(): SupabaseClient {
  if (!ONLINE_ENABLED) throw new Error("Chưa cài đặt chế độ online");
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
  return client;
}

/** Đảm bảo máy này có danh tính ẩn danh. Trả về user id và access token. */
export async function ensureSession(): Promise<{ userId: string; token: string }> {
  const sb = supabaseBrowser();
  const { data } = await sb.auth.getSession();
  let session = data.session;
  if (!session) {
    const { data: signed, error } = await sb.auth.signInAnonymously();
    if (error || !signed.session) throw new Error(error?.message || "Không tạo được danh tính ẩn danh");
    session = signed.session;
  }
  return { userId: session.user.id, token: session.access_token };
}
