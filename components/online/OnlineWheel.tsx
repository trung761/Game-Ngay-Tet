"use client";

import { useEffect, useRef, useState } from "react";
import type { Player } from "@/lib/types";
import { CARD_BY_ID, TREASURE_KINDS, TREASURE_META, TYPE_META, treasuresOf, type ResolveChoice } from "@/lib/lixi";
import { formatDateTime } from "@/lib/session";
import { chime, unlockAudio, vibrate } from "@/lib/sound";
import type { WheelView } from "@/lib/online/types";
import { LixiWheel } from "../LixiWheel";
import { LixiReveal } from "../LixiReveal";
import { Modal } from "../Modal";
import { ColorDot } from "../PlayerChip";
import { isOnline, personOf, type GameProps } from "./OnlineRoom";

const SOUND_KEY = "online:sound";

export function OnlineWheel({ api, room }: GameProps<WheelView>) {
  const g = room.game;
  const amHost = room.hostId === room.me;
  const [sound, setSound] = useState(true);
  const [revealFor, setRevealFor] = useState<{ id: string; late: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => setSound(localStorage.getItem(SOUND_KEY) !== "0"), []);

  const players: Player[] = room.players.map((p) => ({ id: p.id, name: p.name, color: p.color }));
  const active = g.active;
  const turnPerson = g.turn ? personOf(room, g.turn) : null;
  const myTurn = g.turn === room.me && !active;
  const nextId = (() => {
    const order = room.players.map((p) => p.id);
    const i = g.turn ? order.indexOf(g.turn) : -1;
    return order.length ? order[(i + g.direction + order.length) % order.length] : null;
  })();

  // Đến lượt mình: rung và kêu.
  const lastTurn = useRef(g.turn);
  useEffect(() => {
    if (g.turn === room.me && lastTurn.current !== room.me) {
      vibrate([80, 60, 80]);
      if (sound) chime([659, 784, 988]);
    }
    lastTurn.current = g.turn;
  }, [g.turn, room.me, sound]);

  // Lượt vừa xong: báo kết quả cho cả phòng.
  const lastLog = useRef(g.log[0]?.id);
  useEffect(() => {
    const top = g.log[0];
    if (top && top.id !== lastLog.current && lastLog.current !== undefined) {
      const c = top.cardId ? CARD_BY_ID.get(top.cardId) : null;
      setFlash(`${personOf(room, top.playerId).name}: ${c ? c.title + " · " : ""}${top.note}`);
      window.setTimeout(() => setFlash(null), 3500);
    }
    lastLog.current = top?.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.log[0]?.id]);

  // Không còn lượt đang mở thì đóng màn xé bao.
  useEffect(() => {
    if (!active || (revealFor && revealFor.id !== active.id)) setRevealFor(null);
  }, [active, revealFor]);

  async function spin() {
    if (busy) return;
    if (sound) unlockAudio();
    setBusy(true);
    try {
      await api.act("spin", {}, { guard: true });
    } catch {
    } finally {
      setBusy(false);
    }
  }

  async function tear() {
    if (!active) return;
    // Giờ của máy có thể lệch chút ít so với server: thử lại vài lần nếu server bảo vòng chưa dừng.
    for (let i = 0; i < 4; i++) {
      try {
        await api.act("open", { spinId: active.id }, { quiet: i < 3 });
        return;
      } catch {
        await new Promise((r) => window.setTimeout(r, 700));
      }
    }
  }

  async function resolve(choice: ResolveChoice) {
    if (!active || busy) return;
    setBusy(true);
    try {
      await api.act("resolve", { spinId: active.id, choice }, { guard: true });
    } catch {
    } finally {
      setBusy(false);
    }
  }

  const wheelSpin = active
    ? { key: active.id, slot: active.slot, startAt: active.startedAt - api.offset, duration: active.durationMs }
    : null;
  const card = active?.cardId ? (CARD_BY_ID.get(active.cardId) ?? null) : null;
  const spinner = active ? players.find((p) => p.id === active.playerId) : null;

  if (players.length < 2) {
    return (
      <div className="mt-8 flex flex-col items-center gap-3 text-center text-slate-600">
        <div className="text-5xl">🧧</div>
        <p>Chờ thêm người vào phòng (cần ít nhất 2 người).</p>
        <p className="text-sm">Bấm “Mời” ở trên để gửi mã hoặc mã QR.</p>
      </div>
    );
  }

  const turnOnline = g.turn ? isOnline(api as never, room as never, g.turn) : true;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl bg-gradient-to-br from-red-600 to-red-800 p-4 text-center text-white shadow-md">
        <div className="text-sm opacity-80">{active ? "Đang quay" : "Lượt quay của"}</div>
        <div className="flex items-center justify-center gap-2 text-2xl font-black">
          {turnPerson && <span className="inline-block h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: turnPerson.color }} />}
          {g.turn === room.me ? "Bạn!" : turnPerson?.name}
          {!turnOnline && <span className="rounded-full bg-white/20 px-2 text-xs font-semibold">offline</span>}
        </div>
        <div className="mt-1 text-xs opacity-80">
          Thứ tự: {g.direction === 1 ? "xuôi ↓" : "ngược ↑"} · tiếp theo: {nextId ? personOf(room, nextId).name : "–"}
        </div>
      </section>

      {flash && <div className="anim-rise-in rounded-xl bg-amber-100 px-3 py-2 text-center font-semibold text-amber-900">{flash}</div>}

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <LixiWheel
          spin={wheelSpin}
          sound={sound}
          onDone={(_, late) => {
            if (active) window.setTimeout(() => setRevealFor({ id: active.id, late }), late ? 0 : 350);
          }}
        />
        {myTurn ? (
          <button
            onClick={spin}
            disabled={busy}
            className="mt-4 h-16 w-full animate-pulse rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-xl font-black text-red-800 shadow-md active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? "Đang quay…" : "🧧 QUAY"}
          </button>
        ) : (
          <p className="mt-4 rounded-xl bg-slate-50 py-3 text-center font-semibold text-slate-600">
            {active
              ? `${spinner?.name ?? "?"} ${active.status === "spinning" ? "đang quay…" : "đang mở bao…"}`
              : `Chờ ${turnPerson?.name ?? "?"} quay…`}
          </p>
        )}
        {amHost && !myTurn && (
          <button onClick={() => void api.act("skipTurn", {}, { guard: true }).catch(() => {})} className="mt-2 h-11 w-full rounded-xl bg-slate-100 text-sm font-semibold">
            ⏭ Bỏ qua lượt của {turnPerson?.name}
          </button>
        )}
      </section>

      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-2 font-semibold">Túi bảo vật</h2>
        <div className="flex flex-col gap-1.5">
          {room.players.map((p) => {
            const t = treasuresOf(g.treasures, p.id);
            return (
              <div key={p.id} className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 ${p.id === g.turn ? "bg-red-50 ring-2 ring-red-200" : "bg-slate-50"}`}>
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${isOnline(api as never, room as never, p.id) ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <ColorDot color={p.color} />
                  <span className="truncate">
                    {p.name}
                    {p.id === room.me && <span className="font-normal text-slate-500"> (bạn)</span>}
                  </span>
                </span>
                <span className="flex shrink-0 gap-2 text-sm">
                  {TREASURE_KINDS.map((k) => (
                    <span key={k} className={t[k] ? "" : "opacity-25"} title={TREASURE_META[k].name}>
                      {TREASURE_META[k].icon}
                      <b className="ml-0.5 tabular-nums">{t[k]}</b>
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-1 font-semibold">Tuỳ chọn</h2>
        <label className="flex min-h-[48px] items-center justify-between gap-3">
          <span className="text-[15px]">Cả nhóm bấm 👍 / 👎 để chấm thử thách{!amHost && " (chủ phòng chỉnh)"}</span>
          <input
            type="checkbox"
            checked={g.voting}
            disabled={!amHost}
            onChange={(e) => void api.act("setVoting", { voting: e.target.checked }).catch(() => {})}
            className="h-6 w-6 shrink-0"
          />
        </label>
        <label className="flex min-h-[48px] items-center justify-between gap-3">
          <span className="text-[15px]">Âm thanh trên máy này</span>
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => {
              setSound(e.target.checked);
              localStorage.setItem(SOUND_KEY, e.target.checked ? "1" : "0");
            }}
            className="h-6 w-6 shrink-0"
          />
        </label>
        {amHost && (
          <button onClick={() => setUndoOpen(true)} disabled={!g.canUndo} className="mt-1 h-11 w-full rounded-xl bg-slate-100 text-sm font-semibold disabled:opacity-40">
            ↶ Hoàn tác lượt vừa rồi
          </button>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Các lượt đã quay</h2>
        {g.log.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có lượt nào.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {g.log.map((l) => {
              const c = l.cardId ? CARD_BY_ID.get(l.cardId) : null;
              const p = personOf(room, l.playerId);
              const meta = c ? TYPE_META[c.type] : null;
              return (
                <li key={l.id} className="rounded-xl bg-white px-3 py-2 text-sm shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <ColorDot color={p.color} />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-400">
                      #{l.no} · {formatDateTime(l.startedAt)}
                    </span>
                  </div>
                  <div>
                    {c && meta && (
                      <span className={`font-semibold ${meta.text}`}>
                        {meta.icon} {c.title}
                      </span>
                    )}
                    {l.note && <span className="text-slate-500"> · {l.note}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {active && revealFor?.id === active.id && spinner && (
        <LixiReveal
          key={active.id}
          card={card}
          opened={active.status !== "spinning" && !!card}
          skipIntro={revealFor.late}
          player={spinner}
          players={players}
          treasures={g.treasures}
          voting={g.voting}
          sound={sound}
          canAct={active.playerId === room.me}
          busy={busy}
          onTear={() => void tear()}
          onResolve={(c) => void resolve(c)}
          timerStartAt={active.timerStartAt == null ? null : active.timerStartAt - api.offset}
          onStartTimer={() => void api.act("startTimer", { spinId: active.id }).catch(() => {})}
          votes={g.votes}
          onVote={(v) => void api.act("vote", { spinId: active.id, vote: v }).catch(() => {})}
          oneVotePerPerson
        />
      )}

      <Modal
        open={undoOpen}
        title="Hoàn tác lượt vừa rồi?"
        onClose={() => setUndoOpen(false)}
        actions={[
          {
            label: "Hoàn tác",
            variant: "danger",
            onClick: () => {
              void api.act("undo", {}, { guard: true }).catch(() => {});
              setUndoOpen(false);
            },
          },
          { label: "Huỷ", onClick: () => setUndoOpen(false) },
        ]}
      >
        <p className="text-slate-700">
          {g.log[0] ? `Lượt #${g.log[0].no} của ${personOf(room, g.log[0].playerId).name} bị huỷ: bảo vật trả về như trước, lượt quay quay lại người đó.` : ""}
        </p>
      </Modal>
    </div>
  );
}
