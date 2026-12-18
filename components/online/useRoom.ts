"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { ensureSession, supabaseBrowser } from "@/lib/supabase/browser";
import { ApiError, onlineApi, onlineMemory } from "@/lib/online/client";
import { HEARTBEAT_MS, type RoomPreview, type RoomSnapshot } from "@/lib/online/types";

export type Connection = "connecting" | "online" | "reconnecting";

export type RoomStatus =
  | { kind: "loading" }
  | { kind: "join"; preview: RoomPreview }
  | { kind: "ready" }
  | { kind: "removed" }
  | { kind: "error"; message: string; notFound: boolean };

export type Presence = { online: Set<string>; activity: Record<string, string> };

export type RoomApi<G> = {
  status: RoomStatus;
  room: RoomSnapshot<G> | null;
  connection: Connection;
  presence: Presence;
  /** Lệch giờ giữa server và máy này: giờ server ≈ Date.now() + offset. */
  offset: number;
  toast: string | null;
  setToast: (t: string | null) => void;
  refresh: () => void;
  join: (name: string) => Promise<void>;
  /** Nhập mã giữ chỗ để lấy lại chỗ cũ. */
  reclaim: (key: string) => Promise<void>;
  /** Gửi một thao tác. guard = true: chỉ thành công nếu không ai cập nhật xen vào. */
  act: (type: string, input?: unknown, opts?: { guard?: boolean; quiet?: boolean }) => Promise<unknown>;
  setActivity: (text: string | null) => void;
};

/** Kết nối tới một phòng online: tải trạng thái, nghe thay đổi, biết ai đang online, tự kết nối lại. */
export function useRoom<G>(code: string): RoomApi<G> {
  const [status, setStatus] = useState<RoomStatus>({ kind: "loading" });
  const [room, setRoom] = useState<RoomSnapshot<G> | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [presence, setPresence] = useState<Presence>({ online: new Set(), activity: {} });
  const [offset, setOffset] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const roomRef = useRef<RoomSnapshot<G> | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const activityRef = useRef<string | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const triedKey = useRef(false);

  const load = useCallback(async () => {
    // Một lần tải tại một thời điểm; có tín hiệu mới trong lúc tải thì tải thêm một lần nữa.
    if (loading.current) {
      again.current = true;
      return loading.current;
    }
    const run = async () => {
      do {
        again.current = false;
        const t0 = Date.now();
        try {
          const res = await onlineApi.getRoom(code);
          if (res.member) {
            const r = res.room as RoomSnapshot<G>;
            setOffset(r.serverNow - (t0 + Date.now()) / 2);
            // Bỏ qua bản cũ hơn bản đang có (về muộn).
            if (!roomRef.current || r.version >= roomRef.current.version) {
              roomRef.current = r;
              setRoom(r);
            }
            setStatus({ kind: "ready" });
            onlineMemory.setLastRoom(r.code);
          } else {
            if (roomRef.current) {
              roomRef.current = null;
              setRoom(null);
              setStatus({ kind: "removed" });
              onlineMemory.setLastRoom(null);
            } else {
              // Máy này có mã giữ chỗ của phòng (vd. đăng nhập lại, đổi danh tính): tự lấy lại chỗ cũ.
              const key = onlineMemory.seatKey(code);
              if (key && !triedKey.current) {
                triedKey.current = true;
                try {
                  await onlineApi.reclaim(code, key);
                  again.current = true;
                  continue;
                } catch {
                  onlineMemory.setSeatKey(code, null);
                }
              }
              setStatus({ kind: "join", preview: res.preview });
            }
          }
        } catch (e) {
          const err = e as ApiError;
          if (err.status === 404) {
            if (onlineMemory.lastRoom() === code) onlineMemory.setLastRoom(null);
            setStatus({ kind: "error", message: err.message, notFound: true });
          } else if (!roomRef.current) {
            setStatus({ kind: "error", message: err.message, notFound: false });
          }
          // Đang chơi mà lỗi mạng: giữ trạng thái cũ, thanh kết nối sẽ báo.
        }
      } while (again.current);
    };
    loading.current = run().finally(() => {
      loading.current = null;
    });
    return loading.current;
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  const roomId = room?.id ?? null;
  const me = room?.me ?? null;

  // Realtime: nghe dòng rooms của phòng này (mọi thao tác đều tăng version) + presence.
  useEffect(() => {
    if (!roomId || !me) return;
    const sb = supabaseBrowser();
    let disposed = false;
    let channel: RealtimeChannel | null = null;

    (async () => {
      const { token } = await ensureSession();
      await sb.realtime.setAuth(token);
      if (disposed) return;
      // Kênh private: Supabase chỉ cho thành viên phòng vào (xem migration realtime_private).
      channel = sb.channel(`room:${code}`, { config: { private: true, presence: { key: me } } });
      channelRef.current = channel;
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, () => void load())
        .on("presence", { event: "sync" }, () => {
          const st = channel!.presenceState<{ activity?: string | null }>();
          const online = new Set(Object.keys(st));
          const activity: Record<string, string> = {};
          for (const [uid, metas] of Object.entries(st)) {
            const a = metas.find((m) => m.activity)?.activity;
            if (a) activity[uid] = a;
          }
          setPresence({ online, activity });
        })
        .subscribe((s) => {
          if (s === "SUBSCRIBED") {
            setConnection("online");
            void channel!.track({ activity: activityRef.current });
            // Vừa kết nối (lại): đọc lại toàn bộ trạng thái, phòng khi đã lỡ tín hiệu.
            void load();
          } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
            if (!disposed) setConnection("reconnecting");
          }
        });
    })();

    return () => {
      disposed = true;
      channelRef.current = null;
      if (channel) void sb.removeChannel(channel);
    };
  }, [roomId, me, code, load]);

  // Mất mạng / quay lại tab: báo trạng thái và đọc lại.
  useEffect(() => {
    if (!roomId) return;
    const onOffline = () => setConnection("reconnecting");
    const onWake = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onWake);
    document.addEventListener("visibilitychange", onWake);
    // Lưới an toàn: thỉnh thoảng đọc lại dù không có tín hiệu.
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15_000);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onWake);
      document.removeEventListener("visibilitychange", onWake);
      window.clearInterval(poll);
    };
  }, [roomId, load]);

  // Nhịp “còn sống” để server biết ai còn kết nối (dùng cho chuyển chủ phòng).
  useEffect(() => {
    if (!roomId) return;
    const beat = () => {
      if (document.visibilityState === "visible") onlineApi.heartbeat(code).catch(() => {});
    };
    beat();
    const id = window.setInterval(beat, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [roomId, code]);

  const join = useCallback(
    async (name: string) => {
      await onlineApi.join(code, name);
      onlineMemory.setName(name);
      await load();
    },
    [code, load],
  );

  const reclaim = useCallback(
    async (key: string) => {
      await onlineApi.reclaim(code, key);
      onlineMemory.setSeatKey(code, key.trim().toUpperCase());
      await load();
    },
    [code, load],
  );

  const act = useCallback(
    async (type: string, input: unknown = {}, opts: { guard?: boolean; quiet?: boolean } = {}) => {
      try {
        const res = await onlineApi.action(code, type, input, opts.guard ? roomRef.current?.version : undefined);
        void load();
        return res.reply;
      } catch (e) {
        const err = e as ApiError;
        if (!opts.quiet) setToast(err.message);
        void load();
        throw err;
      }
    },
    [code, load],
  );

  const setActivity = useCallback((text: string | null) => {
    if (activityRef.current === text) return;
    activityRef.current = text;
    void channelRef.current?.track({ activity: text });
  }, []);

  return {
    status,
    room,
    connection,
    presence,
    offset,
    toast,
    setToast,
    refresh: () => void load(),
    join,
    reclaim,
    act,
    setActivity,
  };
}
