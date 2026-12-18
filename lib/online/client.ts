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
  createRoom: async (mode: Mode, name: string, options: unknown) => {
    const res = await post<{ code: string; key: string }>("/api/rooms", { mode, name, options });
    onlineMemory.setSeatKey(res.code, res.key);
    return res;
  },
  getRoom: (code: string) =>
    call<{ member: true; room: RoomSnapshot } | { member: false; preview: RoomPreview }>(`/api/rooms/${code}`),
  join: async (code: string, name: string) => {
    const res = await post<{ ok: true; key?: string }>(`/api/rooms/${code}/join`, { name });
    if (res.key) onlineMemory.setSeatKey(code, res.key);
    return res;
  },
  reclaim: (code: string, key: string) => post<{ ok: true }>(`/api/rooms/${code}/reclaim`, { key }),
  newSeatKey: async (code: string) => {
    const res = await post<{ key: string }>(`/api/rooms/${code}/seat-key`, {});
    onlineMemory.setSeatKey(code, res.key);
    return res;
  },
  action: (code: string, type: string, input: unknown, version?: number) =>
    post<{ version: number; reply?: unknown }>(`/api/rooms/${code}/action`, { type, input, version }),
  heartbeat: (code: string) => post<{ ok: true }>(`/api/rooms/${code}/heartbeat`, {}),
  myRoom: () => call<{ room: { code: string; mode: Mode } | null }>("/api/me/room"),
};

// ---------- Ghi nhớ trên máy ----------

const LAST_ROOM = "online:lastRoom";
const LAST_NAME = "online:name";
const STAY_HOME = "online:stayHome";
const SEAT_KEYS = "online:seatKeys";

type SeatKeys = Record<string, { key: string; at: number }>;
function readSeatKeys(): SeatKeys {
  try {
    return JSON.parse(localStorage.getItem(SEAT_KEYS) || "{}") as SeatKeys;
  } catch {
    return {};
  }
}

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
  /** Mã giữ chỗ của máy này trong từng phòng (giữ 20 phòng gần nhất). */
  seatKey: (code: string): string | null => (typeof localStorage === "undefined" ? null : (readSeatKeys()[code]?.key ?? null)),
  setSeatKey: (code: string, key: string | null) => {
    const all = readSeatKeys();
    if (key) all[code] = { key, at: Date.now() };
    else delete all[code];
    const kept = Object.entries(all)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, 20);
    localStorage.setItem(SEAT_KEYS, JSON.stringify(Object.fromEntries(kept)));
  },
};

export function roomUrl(code: string): string {
  return `${window.location.origin}/p/${code}`;
}
