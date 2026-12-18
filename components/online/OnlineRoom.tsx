"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ONLINE_ENABLED } from "@/lib/supabase/config";
import { onlineApi, onlineMemory, roomUrl } from "@/lib/online/client";
import { HOST_TIMEOUT_MS, MAX_NAME_LENGTH, MODE_META, type OnlinePlayer, type RoomSnapshot } from "@/lib/online/types";
import { Modal } from "../Modal";
import { QrCode } from "./QrCode";
import { useRoom, type RoomApi } from "./useRoom";
import { OnlineScore } from "./OnlineScore";
import { OnlineWheel } from "./OnlineWheel";
import { OnlineFortune } from "./OnlineFortune";

export type GameProps<G> = { api: RoomApi<G>; room: RoomSnapshot<G> };

/** Màn một phòng online: /p/MÃ */
export function OnlineRoom({ code }: { code: string }) {
  if (!ONLINE_ENABLED) {
    return (
      <Centered>
        <div className="text-5xl">🔌</div>
        <p className="font-semibold">Chưa cài đặt chế độ online</p>
        <p className="text-sm text-slate-500">Các trò chơi một máy vẫn dùng bình thường.</p>
        <HomeLink />
      </Centered>
    );
  }
  return <RoomInner code={code} />;
}

function RoomInner({ code }: { code: string }) {
  const api = useRoom<unknown>(code);
  const { status, room } = api;

  if (status.kind === "loading") return <Centered>Đang vào phòng {code}…</Centered>;
  if (status.kind === "error") {
    return (
      <Centered>
        <div className="text-5xl">{status.notFound ? "🔍" : "⚠️"}</div>
        <p className="font-semibold">{status.message}</p>
        {!status.notFound && (
          <button onClick={api.refresh} className="h-12 rounded-xl bg-blue-600 px-5 font-semibold text-white">
            Thử lại
          </button>
        )}
        <HomeLink />
      </Centered>
    );
  }
  if (status.kind === "removed") {
    return (
      <Centered>
        <div className="text-5xl">👋</div>
        <p className="font-semibold">Bạn không còn ở trong phòng {code}.</p>
        <p className="text-sm text-slate-500">
          Có thể bạn đã rời phòng, bị chủ phòng mời ra, hoặc chỗ của bạn vừa được chuyển sang máy khác bằng mã giữ chỗ.
        </p>
        <HomeLink />
      </Centered>
    );
  }
  if (status.kind === "join") return <JoinForm api={api} code={code} preview={status.preview} />;
  if (!room) return null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <TopBar api={api} room={room} />
      <main className="flex-1 px-3 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3">
        {room.mode === "score" && <OnlineScore api={api as never} room={room as never} />}
        {room.mode === "wheel" && <OnlineWheel api={api as never} room={room as never} />}
        {room.mode === "fortune" && <OnlineFortune api={api as never} room={room as never} />}
      </main>
      <Toast text={api.toast} onDone={() => api.setToast(null)} />
    </div>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center text-slate-700">{children}</div>;
}

function HomeLink() {
  return (
    <Link href="/" onClick={() => onlineMemory.setStayHome()} className="text-blue-600 underline">
      Về trang chủ
    </Link>
  );
}

function Toast({ text, onDone }: { text: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!text) return;
    const t = window.setTimeout(onDone, 3500);
    return () => window.clearTimeout(t);
  }, [text, onDone]);
  if (!text) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4">
      <div role="status" className="anim-rise-in max-w-sm rounded-2xl bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-white shadow-xl">
        {text}
      </div>
    </div>
  );
}

// ---------------- Vào phòng ----------------

function JoinForm({ api, code, preview }: { api: RoomApi<unknown>; code: string; preview: { mode: keyof typeof MODE_META; playerCount: number; full: boolean } }) {
  const [name, setName] = useState(() => onlineMemory.name());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [key, setKey] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const meta = MODE_META[preview.mode];

  async function useKey() {
    setBusy(true);
    setKeyError(null);
    try {
      await api.reclaim(key);
    } catch (e) {
      setKeyError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.join(name);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Centered>
      <div className="text-6xl">{meta.icon}</div>
      <div>
        <p className="text-sm text-slate-500">Phòng {code}</p>
        <h1 className="text-2xl font-black">{meta.label}</h1>
        <p className="text-sm text-slate-500">{preview.playerCount} người đang ở trong phòng</p>
      </div>
      {preview.full ? (
        <p className="font-semibold text-red-600">Phòng đã đủ người.</p>
      ) : (
        <form
          className="flex w-full flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="text-left text-sm font-semibold" htmlFor="join-name">
            Tên của bạn
          </label>
          <input
            id="join-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            placeholder="Ví dụ: Vinh"
            className="h-14 rounded-xl border border-slate-300 bg-white px-4 text-lg"
          />
          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          <button disabled={busy || !name.trim()} className="h-14 rounded-xl bg-red-600 text-lg font-bold text-white disabled:opacity-50">
            {busy ? "Đang vào…" : "Vào phòng"}
          </button>
        </form>
      )}
      <div className="w-full rounded-xl bg-white p-3 text-left text-sm shadow-sm">
        {!showKey ? (
          <button onClick={() => setShowKey(true)} className="w-full text-left font-semibold text-blue-700">
            🔑 Đã vào phòng này trên máy / trình duyệt khác? Dùng mã giữ chỗ
          </button>
        ) : (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void useKey();
            }}
          >
            <label htmlFor="seat-key" className="font-semibold">
              Mã giữ chỗ
            </label>
            <p className="text-slate-500">Lấy lại đúng chỗ cũ: tên, điểm, lượt chơi, cả quyền chủ phòng nếu bạn đang là chủ.</p>
            <input
              id="seat-key"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              maxLength={20}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="XXXXX-XXXXX"
              className="h-12 rounded-xl border border-slate-300 bg-white px-4 font-mono text-lg tracking-widest"
            />
            {keyError && <p className="font-semibold text-red-600">{keyError}</p>}
            <button disabled={busy || key.replace(/[^A-Z0-9]/gi, "").length < 10} className="h-12 rounded-xl bg-blue-600 font-bold text-white disabled:opacity-50">
              Lấy lại chỗ của tôi
            </button>
          </form>
        )}
      </div>
      <HomeLink />
    </Centered>
  );
}

// ---------------- Thanh trên cùng ----------------

export function isOnline(api: RoomApi<unknown>, room: RoomSnapshot<unknown>, id: string): boolean {
  if (api.connection === "online") return api.presence.online.has(id);
  return Date.now() + api.offset - (room.players.find((p) => p.id === id)?.lastSeenAt ?? 0) < HOST_TIMEOUT_MS;
}

function TopBar({ api, room }: { api: RoomApi<unknown>; room: RoomSnapshot<unknown> }) {
  const [copied, setCopied] = useState(false);
  const [invite, setInvite] = useState(false);
  const [people, setPeople] = useState(false);
  const onlineCount = room.players.filter((p) => isOnline(api, room, p.id)).length;
  const meta = MODE_META[room.mode];

  async function copy() {
    try {
      await navigator.clipboard.writeText(roomUrl(room.code));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setInvite(true);
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-slate-100/90 px-3 pb-2 pt-safe backdrop-blur">
      <div className="flex items-center gap-2 pt-2">
        <Link href="/" onClick={() => onlineMemory.setStayHome()} aria-label="Về trang chủ" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg shadow-sm">
          🏠
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-red-700">
            {meta.icon} {meta.label}
          </div>
          <button onClick={copy} className="flex items-center gap-1 text-xs text-slate-600" aria-label="Sao chép link phòng">
            Phòng <b className="font-mono text-sm tracking-widest text-slate-900">{room.code}</b>
            <span>{copied ? "✓ đã chép link" : "⧉"}</span>
          </button>
        </div>
        <button onClick={() => setPeople(true)} className="flex h-10 items-center gap-1.5 rounded-xl bg-white px-2.5 text-sm font-semibold shadow-sm" aria-label="Người trong phòng">
          <span
            className={`h-2.5 w-2.5 rounded-full ${api.connection === "online" ? "bg-emerald-500" : api.connection === "connecting" ? "bg-amber-400" : "animate-pulse bg-red-500"}`}
          />
          👥 {onlineCount}/{room.players.length}
        </button>
        <button onClick={() => setInvite(true)} className="h-10 rounded-xl bg-red-600 px-3 text-sm font-semibold text-white shadow-sm">
          Mời
        </button>
      </div>
      {api.connection === "reconnecting" && (
        <div className="mt-2 rounded-lg bg-amber-100 px-3 py-1.5 text-center text-sm font-semibold text-amber-800">Đang kết nối lại…</div>
      )}
      <HostClaimBar api={api} room={room} />
      <Modal open={invite} title="Mời vào phòng" onClose={() => setInvite(false)}>
        <InviteBox code={room.code} />
      </Modal>
      <Modal open={people} title={`Người trong phòng (${room.players.length})`} onClose={() => setPeople(false)}>
        <PeopleList api={api} room={room} onClose={() => setPeople(false)} />
      </Modal>
    </header>
  );
}

function InviteBox({ code }: { code: string }) {
  const url = roomUrl(code);
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <QrCode text={url} />
      <div className="font-mono text-4xl font-black tracking-[0.3em]">{code}</div>
      <p className="break-all text-sm text-slate-500">{url}</p>
      <div className="grid w-full grid-cols-2 gap-2">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {}
          }}
          className="h-12 rounded-xl bg-slate-100 font-semibold"
        >
          {copied ? "✓ Đã chép" : "⧉ Chép link"}
        </button>
        <button
          onClick={() => navigator.share?.({ title: "Vào phòng chơi Tết", text: `Vào phòng ${code} nhé!`, url }).catch(() => {})}
          className="h-12 rounded-xl bg-red-600 font-semibold text-white"
        >
          ↗ Chia sẻ
        </button>
      </div>
    </div>
  );
}

/** Mã giữ chỗ của máy này: đổi máy / đổi trình duyệt thì nhập mã để lấy lại đúng chỗ. */
function SeatKeyBox({ code, isHost }: { code: string; isHost: boolean }) {
  const [key, setKey] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setKey(onlineMemory.seatKey(code)), [code]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      setKey((await onlineApi.newSeatKey(code)).key);
      setShow(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
      <div className="font-semibold">🔑 Mã giữ chỗ của bạn</div>
      <p className="mt-1 text-slate-600">
        Đổi máy, mở link bằng trình duyệt khác hay lỡ xoá lịch sử thì nhập mã này để lấy lại đúng chỗ của bạn
        {isHost ? ", kể cả quyền chủ phòng" : ""}. Chụp màn hình lưu lại, <b>đừng gửi cho ai</b>.
      </p>
      {key ? (
        <div className="mt-2 flex items-center gap-2">
          <button onClick={() => setShow((v) => !v)} className="h-11 flex-1 rounded-lg bg-white font-mono text-lg font-bold tracking-widest shadow-sm">
            {show ? key : "•••••-•••••  (bấm để xem)"}
          </button>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(key);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              } catch {
                setShow(true);
              }
            }}
            className="h-11 rounded-lg bg-white px-3 font-semibold shadow-sm"
          >
            {copied ? "✓" : "⧉ Chép"}
          </button>
        </div>
      ) : (
        <button disabled={busy} onClick={() => void create()} className="mt-2 h-11 w-full rounded-lg bg-white font-semibold shadow-sm disabled:opacity-50">
          {busy ? "Đang tạo…" : "Tạo mã giữ chỗ cho máy này"}
        </button>
      )}
      {key && (
        <button disabled={busy} onClick={() => void create()} className="mt-1 text-xs text-slate-500 underline disabled:opacity-50">
          Tạo mã mới (mã cũ hết hiệu lực)
        </button>
      )}
      {error && <p className="mt-1 font-semibold text-red-600">{error}</p>}
    </div>
  );
}

function PeopleList({ api, room, onClose }: { api: RoomApi<unknown>; room: RoomSnapshot<unknown>; onClose: () => void }) {
  const router = useRouter();
  const amHost = room.hostId === room.me;
  const [kick, setKick] = useState<OnlinePlayer | null>(null);
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    try {
      await api.act("leave");
      onlineMemory.setLastRoom(null);
      onlineMemory.setStayHome();
      router.push("/");
    } catch {}
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1.5">
        {room.players.map((p) => {
          const on = isOnline(api, room, p.id);
          const activity = api.presence.activity[p.id];
          return (
            <li key={p.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${on ? "bg-emerald-500" : "bg-slate-300"}`} title={on ? "Đang online" : "Offline"} />
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {p.name}
                  {p.id === room.me && <span className="font-normal text-slate-500"> (bạn)</span>}
                </span>
                {activity && <span className="block truncate text-xs text-blue-600">{activity}</span>}
              </span>
              {p.id === room.hostId && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">👑 Chủ phòng</span>}
              {amHost && p.id !== room.me && (
                <button onClick={() => setKick(p)} className="shrink-0 rounded-lg px-2 py-1 text-sm text-red-600" aria-label={`Mời ${p.name} ra khỏi phòng`}>
                  ✕
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <SeatKeyBox code={room.code} isHost={room.hostId === room.me} />
      <p className="text-xs text-slate-500">Phòng tự xoá sau 2 ngày không có ai chơi.</p>
      <button onClick={() => setLeaving(true)} className="h-12 rounded-xl bg-slate-100 font-semibold text-red-600">
        🚪 Rời phòng
      </button>
      <button onClick={onClose} className="h-12 rounded-xl bg-blue-600 font-semibold text-white">
        Đóng
      </button>
      <Modal
        open={!!kick}
        title={`Mời ${kick?.name} ra khỏi phòng?`}
        onClose={() => setKick(null)}
        actions={[
          {
            label: "Mời ra",
            variant: "danger",
            onClick: () => {
              if (kick) void api.act("kick", { userId: kick.id }).catch(() => {});
              setKick(null);
            },
          },
          { label: "Huỷ", onClick: () => setKick(null) },
        ]}
      >
        <p className="text-slate-700">Dùng khi người này không còn chơi. Họ có thể vào lại bằng mã phòng.</p>
      </Modal>
      <Modal
        open={leaving}
        title="Rời phòng?"
        onClose={() => setLeaving(false)}
        actions={[
          { label: "Rời phòng", variant: "danger", onClick: () => void leave() },
          { label: "Ở lại", onClick: () => setLeaving(false) },
        ]}
      >
        <p className="text-slate-700">{amHost ? "Bạn đang là chủ phòng: quyền chủ phòng sẽ chuyển cho người kế tiếp." : "Bạn có thể vào lại bằng mã phòng."}</p>
      </Modal>
    </div>
  );
}

/** Chủ phòng mất kết nối quá 60 giây: người kế tiếp (theo chỗ ngồi) thấy nút nhận làm chủ phòng. */
function HostClaimBar({ api, room }: { api: RoomApi<unknown>; room: RoomSnapshot<unknown> }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => force((x) => x + 1), 5000);
    return () => window.clearInterval(id);
  }, []);
  if (room.hostId === room.me) return null;
  if (room.ownerId === room.me) {
    return (
      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-amber-100 px-3 py-1.5 text-sm text-amber-900">
        <span>Bạn là người tạo phòng.</span>
        <button onClick={() => void api.act("reclaimHost").catch(() => {})} className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-white">
          👑 Lấy lại quyền chủ phòng
        </button>
      </div>
    );
  }
  const now = Date.now() + api.offset;
  const host = room.players.find((p) => p.id === room.hostId);
  const hostGone = !host || (!api.presence.online.has(host.id) && now - host.lastSeenAt > HOST_TIMEOUT_MS);
  if (!hostGone) return null;
  // Người kế tiếp sau chủ phòng mà còn online.
  const order = room.players;
  const start = Math.max(0, order.findIndex((p) => p.id === room.hostId));
  let next: OnlinePlayer | undefined;
  for (let k = 1; k <= order.length; k++) {
    const p = order[(start + k) % order.length];
    if (p.id !== room.hostId && (p.id === room.me || now - p.lastSeenAt < HOST_TIMEOUT_MS)) {
      next = p;
      break;
    }
  }
  if (next?.id !== room.me) return null;
  return (
    <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-amber-100 px-3 py-1.5 text-sm text-amber-900">
      <span>Chủ phòng mất kết nối.</span>
      <button onClick={() => void api.act("claimHost", {}, { guard: true }).catch(() => {})} className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-white">
        👑 Nhận làm chủ phòng
      </button>
    </div>
  );
}

/** Tên người chơi (kể cả người đã rời phòng). */
export function personOf(room: RoomSnapshot<unknown>, id: string): { name: string; color: string; left: boolean } {
  const p = room.players.find((x) => x.id === id);
  if (p) return { name: p.name, color: p.color, left: false };
  const f = room.former[id];
  return { name: f?.name ?? "Người đã rời", color: f?.color ?? "#94a3b8", left: true };
}
