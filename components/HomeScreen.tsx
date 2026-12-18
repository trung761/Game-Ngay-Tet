"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { AppState } from "@/lib/types";
import { defaultRankPoints } from "@/lib/scoring";
import { ONLINE_ENABLED } from "@/lib/supabase/config";
import { onlineApi, onlineMemory } from "@/lib/online/client";
import { isValidCode, normalizeCode, roomPath } from "@/lib/online/code";
import { MAX_NAME_LENGTH, MODE_META, type Mode } from "@/lib/online/types";
import { Modal } from "./Modal";

type LocalTab = "play" | "lixi" | "fortune";

const GAMES: { mode: Mode; tab: LocalTab; desc: string; bg: string }[] = [
  { mode: "score", tab: "play", desc: "Ghi điểm theo hạng, tổng luôn bằng 0.", bg: "from-blue-600 to-indigo-700" },
  { mode: "wheel", tab: "lixi", desc: "Rút thẻ thưởng phạt, hoặc quay ra mệnh giá lì xì kèm lời chúc.", bg: "from-red-600 to-rose-700" },
  { mode: "fortune", tab: "fortune", desc: "Lắc ống xăm xin quẻ đầu năm.", bg: "from-amber-500 to-red-600" },
];

export function HomeScreen({ state, onLocal, onGuide }: { state: AppState; onLocal: (tab: LocalTab) => void; onGuide: () => void }) {
  const router = useRouter();
  const [creating, setCreating] = useState<Mode | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [lastRoom, setLastRoom] = useState<string | null>(null);

  useEffect(() => {
    // Chỉ hiện thẻ "đang ở phòng" khi phòng còn tồn tại và mình còn trong đó.
    if (!ONLINE_ENABLED || !onlineMemory.lastRoom()) return;
    let cancelled = false;
    onlineApi
      .myRoom()
      .then(({ room }) => {
        if (cancelled) return;
        onlineMemory.setLastRoom(room?.code ?? null);
        setLastRoom(room?.code ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {lastRoom && ONLINE_ENABLED && (
        <button onClick={() => router.push(roomPath(lastRoom))} className="flex items-center justify-between rounded-2xl bg-emerald-600 px-4 py-3 text-left text-white shadow-md">
          <span>
            <span className="block text-sm opacity-90">Bạn đang ở phòng online</span>
            <b className="font-mono text-xl tracking-widest">{lastRoom}</b>
          </span>
          <span className="font-semibold">Quay lại →</span>
        </button>
      )}

      {GAMES.map((g) => {
        const meta = MODE_META[g.mode];
        return (
          <section key={g.mode} className={`rounded-2xl bg-gradient-to-br ${g.bg} p-4 text-white shadow-md`}>
            <div className="flex items-center gap-3">
              <span className="text-4xl">{meta.icon}</span>
              <div>
                <h2 className="text-xl font-black">{meta.label}</h2>
                <p className="text-sm opacity-90">{g.desc}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => onLocal(g.tab)} className="h-12 rounded-xl bg-white font-bold text-slate-800 active:scale-[0.98]">
                📱 Chơi một máy
              </button>
              <button
                onClick={() => setCreating(g.mode)}
                disabled={!ONLINE_ENABLED}
                className="h-12 rounded-xl bg-white/20 font-bold ring-2 ring-white/60 active:scale-[0.98] disabled:opacity-50"
              >
                🌐 Chơi online
              </button>
            </div>
          </section>
        );
      })}

      <button
        onClick={() => setJoinOpen(true)}
        disabled={!ONLINE_ENABLED}
        className="h-14 rounded-2xl bg-slate-900 text-lg font-bold text-white shadow-md active:scale-[0.98] disabled:opacity-50"
      >
        🔑 Vào phòng bằng mã
      </button>
      {!ONLINE_ENABLED && <p className="text-center text-sm text-slate-500">Chưa cài đặt chế độ online. Các trò một máy vẫn chơi bình thường.</p>}
      <p className="text-center text-sm text-slate-500">
        Chơi online: mỗi người một điện thoại, vào chung một phòng.{" "}
        <button onClick={onGuide} className="text-blue-600 underline">
          Xem hướng dẫn
        </button>
      </p>

      {creating && <CreateRoomDialog mode={creating} state={state} onClose={() => setCreating(null)} />}
      {joinOpen && <JoinCodeDialog onClose={() => setJoinOpen(false)} />}
    </div>
  );
}

/** Luật lấy từ phần chơi một máy trên máy này, mang theo vào phòng online. */
function optionsFor(mode: Mode, state: AppState): unknown {
  if (mode === "score") {
    const custom = state.rankPoints.length === state.players.length && JSON.stringify(state.rankPoints) !== JSON.stringify(defaultRankPoints(state.players.length));
    return { gameName: state.gameName, rankPoints: custom ? state.rankPoints : null, impactTypes: state.impactTypes };
  }
  if (mode === "wheel") return { voting: state.lixi.voting };
  return { customs: state.fortune.customs, useCustoms: state.fortune.useCustoms };
}

function CreateRoomDialog({ mode, state, onClose }: { mode: Mode; state: AppState; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(() => onlineMemory.name());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = MODE_META[mode];

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const { code } = await onlineApi.createRoom(mode, name, optionsFor(mode, state));
      onlineMemory.setName(name.trim());
      onlineMemory.setLastRoom(code);
      router.push(roomPath(code));
    } catch (e) {
      const msg = (e as Error).message;
      setError(/anonymous/i.test(msg) ? "Supabase chưa bật đăng nhập ẩn danh (Anonymous Sign-In)." : msg);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={`${meta.icon} Tạo phòng ${meta.label}`}
      onClose={onClose}
      actions={[
        { label: busy ? "Đang tạo…" : "Tạo phòng online", variant: "primary", disabled: busy || !name.trim(), onClick: () => void create() },
        { label: "Huỷ", onClick: onClose },
      ]}
    >
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Tên của bạn
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoFocus
          placeholder="Ví dụ: Vinh"
          className="h-14 rounded-xl border border-slate-300 px-4 text-lg font-normal"
        />
      </label>
      <p className="mt-2 text-sm text-slate-500">
        Bạn sẽ là chủ phòng.{mode === "score" && " Luật tính điểm lấy từ phần “Luật” trên máy này, sửa lại được trong phòng."} Tạo xong thì gửi mã, link
        hoặc mã QR cho mọi người.
      </p>
      {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </Modal>
  );
}

function JoinCodeDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const valid = isValidCode(code);
  return (
    <Modal
      open
      title="Vào phòng bằng mã"
      onClose={onClose}
      actions={[
        { label: "Vào phòng", variant: "primary", disabled: !valid, onClick: () => router.push(roomPath(code)) },
        { label: "Huỷ", onClick: onClose },
      ]}
    >
      <input
        value={code}
        onChange={(e) => setCode(normalizeCode(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && valid) router.push(roomPath(code));
        }}
        autoFocus
        autoCapitalize="characters"
        autoComplete="off"
        placeholder="VD: TET27"
        aria-label="Mã phòng"
        className="h-16 w-full rounded-xl border border-slate-300 text-center font-mono text-3xl font-black uppercase tracking-[0.3em]"
      />
      {code.length === 5 && !valid && <p className="mt-2 text-sm text-red-600">Mã có ký tự không hợp lệ (mã phòng không dùng 0, O, 1, I, L).</p>}
    </Modal>
  );
}

/** Mở lại trang thì tự quay về phòng đang chơi (trừ khi vừa chủ động về trang chủ). */
export function useAutoReturn() {
  const router = useRouter();
  useEffect(() => {
    if (!ONLINE_ENABLED || onlineMemory.stayHome() || !onlineMemory.lastRoom()) return;
    let cancelled = false;
    onlineApi
      .myRoom()
      .then(({ room }) => {
        if (cancelled) return;
        if (room) router.replace(roomPath(room.code));
        else onlineMemory.setLastRoom(null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router]);
}
