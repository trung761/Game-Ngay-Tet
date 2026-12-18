"use client";

import { ensureSession } from "../supabase/browser";
import type { Mode, RoomPreview, RoomSnapshot } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token } = await ensureSession();
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Mất kết nối mạng");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || "Có lỗi, thử lại nhé");
  return data as T;
}

const post = <T>(path: string, body: unknown) => call<T>(path, { method: "POST", body: JSON.stringify(body) });

export const onlineApi = {
  createRoom: (mode: Mode, name: string, options: unknown) => post<{ code: string }>("/api/rooms", { mode, name, options }),
  getRoom: (code: string) =>
    call<{ member: true; room: RoomSnapshot } | { member: false; preview: RoomPreview }>(`/api/rooms/${code}`),
  join: (code: string, name: string) => post<{ ok: true }>(`/api/rooms/${code}/join`, { name }),
  action: (code: string, type: string, input: unknown, version?: number) =>
    post<{ version: number; reply?: unknown }>(`/api/rooms/${code}/action`, { type, input, version }),
  heartbeat: (code: string) => post<{ ok: true }>(`/api/rooms/${code}/heartbeat`, {}),
  myRoom: () => call<{ room: { code: string; mode: Mode } | null }>("/api/me/room"),
};

// ---------- Ghi nhớ trên máy ----------

const LAST_ROOM = "online:lastRoom";
const LAST_NAME = "online:name";
const STAY_HOME = "online:stayHome";

export const onlineMemory = {
  lastRoom: () => (typeof localStorage === "undefined" ? null : localStorage.getItem(LAST_ROOM)),
  setLastRoom: (code: string | null) => {
    if (code) localStorage.setItem(LAST_ROOM, code);
    else localStorage.removeItem(LAST_ROOM);
  },
  name: () => (typeof localStorage === "undefined" ? "" : (localStorage.getItem(LAST_NAME) ?? "")),
  setName: (n: string) => localStorage.setItem(LAST_NAME, n),
  /** Người dùng chủ động về trang chủ: trong phiên này không tự chuyển vào phòng nữa. */
  stayHome: () => typeof sessionStorage !== "undefined" && sessionStorage.getItem(STAY_HOME) === "1",
  setStayHome: () => sessionStorage.setItem(STAY_HOME, "1"),
};

export function roomUrl(code: string): string {
  return `${window.location.origin}/p/${code}`;
}
