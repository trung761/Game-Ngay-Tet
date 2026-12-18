"use client";

import { useEffect, useState } from "react";
import type { AppState, LixiState } from "@/lib/types";
import {
  CARD_BY_ID,
  TREASURE_KINDS,
  TREASURE_META,
  TYPE_META,
  drawSpin,
  nextTurn,
  resolveCard,
  treasuresOf,
  type LixiCard,
  type ResolveChoice,
} from "@/lib/lixi";
import { initialLixi } from "@/lib/storage";
import { formatDateTime } from "@/lib/session";
import { newId } from "@/lib/id";
import { unlockAudio } from "@/lib/sound";
import { LixiWheel, type WheelSpin } from "./LixiWheel";
import { LixiReveal, type Votes } from "./LixiReveal";
import { LixiMoney } from "./LixiMoney";
import { Modal } from "./Modal";
import { ColorDot } from "./PlayerChip";

type Mode = "cards" | "money";
const MODE_KEY = "lixi:mode";

/** Vòng Quay Lì Xì có hai kiểu chơi: bốc thẻ thưởng phạt, hoặc quay ra mệnh giá lì xì kèm lời chúc. */
export function LixiScreen(props: { state: AppState; update: (fn: (s: AppState) => AppState) => void; onGoSetup: () => void }) {
  const [mode, setModeState] = useState<Mode>("cards");
  useEffect(() => {
    if (localStorage.getItem(MODE_KEY) === "money") setModeState("money");
  }, []);
  const setMode = (m: Mode) => {
    setModeState(m);
    localStorage.setItem(MODE_KEY, m);
  };
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Kiểu chơi" className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm">
        {(
          [
            ["cards", "🎴 Thẻ thưởng phạt"],
            ["money", "💵 Quay mệnh giá"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`h-11 rounded-xl text-sm font-bold ${mode === m ? "bg-red-600 text-white" : "text-slate-600 active:bg-slate-100"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "cards" ? <LixiCardGame {...props} /> : <LixiMoney players={props.state.players} sound={props.state.lixi.sound} />}
    </div>
  );
}

function LixiCardGame({
  state,
  update,
  onGoSetup,
}: {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  onGoSetup: () => void;
}) {
  const { players, lixi } = state;
  const [spin, setSpin] = useState<(WheelSpin & { card: LixiCard }) | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [card, setCard] = useState<LixiCard | null>(null);
  const [opened, setOpened] = useState(false);
  const [timerStartAt, setTimerStartAt] = useState<number | null>(null);
  const [votes, setVotes] = useState<Votes>({ up: 0, down: 0, mine: null });
  const [resetOpen, setResetOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);

  const setLixi = (fn: (l: LixiState) => LixiState) => update((s) => ({ ...s, lixi: fn(s.lixi) }));

  if (players.length < 2) {
    return (
      <div className="mt-10 flex flex-col items-center gap-4 text-center">
        <div className="text-6xl">🧧</div>
        <p className="text-slate-600">Cần ít nhất 2 người chơi. Người chơi dùng chung với phần Tính điểm.</p>
        <button onClick={onGoSetup} className="h-14 rounded-xl bg-red-600 px-6 text-lg font-semibold text-white">
          Thêm người chơi
        </button>
      </div>
    );
  }

  const turn = lixi.turn % players.length;
  const current = players[turn];

  function startSpin() {
    if (spinning || card) return;
    if (lixi.sound) unlockAudio();
    const { card: drawn, slot } = drawSpin();
    setSpinning(true);
    setSpin({ key: Date.now(), slot, startAt: Date.now(), duration: 4200 + Math.random() * 1200, card: drawn });
  }

  function onWheelDone() {
    window.setTimeout(() => {
      setSpinning(false);
      setOpened(false);
      setTimerStartAt(null);
      setVotes({ up: 0, down: 0, mine: null });
      setCard(spin?.card ?? null);
    }, 350);
  }

  function onResolve(choice: ResolveChoice) {
    if (!card) return;
    const drawn = card;
    const names = Object.fromEntries(players.map((p) => [p.id, p.name]));
    const r = resolveCard(drawn, current.id, lixi.treasures, choice, names);
    setLixi((l) => {
      const direction = r.reverse ? ((l.direction * -1) as 1 | -1) : l.direction;
      return {
        ...l,
        treasures: r.treasures,
        direction,
        turn: r.extraTurn ? turn : nextTurn(turn, direction, players.length),
        log: [{ id: newId(), at: Date.now(), playerId: current.id, cardId: drawn.id, note: r.note }, ...l.log].slice(0, 50),
      };
    });
    setCard(null);
  }

  const byId = new Map(players.map((p) => [p.id, p]));

  return (
    <div className="flex flex-col gap-4">
      {/* Lượt hiện tại */}
      <section className="rounded-2xl bg-gradient-to-br from-red-600 to-red-800 p-4 text-center text-white shadow-md">
        <div className="text-sm opacity-80">Lượt quay của</div>
        <div className="flex items-center justify-center gap-2 text-2xl font-black">
          <span className="inline-block h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: current.color }} />
          {current.name}
        </div>
        <div className="mt-1 text-xs opacity-80">
          Thứ tự: {lixi.direction === 1 ? "xuôi ↓" : "ngược ↑"} · tiếp theo: {players[nextTurn(turn, lixi.direction, players.length)].name}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <LixiWheel spin={spin} sound={lixi.sound} onDone={onWheelDone} />
        <button
          onClick={startSpin}
          disabled={spinning}
          className="mt-4 h-16 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-xl font-black text-red-800 shadow-md active:scale-[0.98] disabled:opacity-60"
        >
          {spinning ? "Đang quay…" : "🧧 QUAY LÌ XÌ"}
        </button>
      </section>

      {/* Túi bảo vật */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-2 font-semibold">Túi bảo vật</h2>
        <div className="flex flex-col gap-1.5">
          {players.map((p, i) => {
            const t = treasuresOf(lixi.treasures, p.id);
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 ${i === turn ? "bg-red-50 ring-2 ring-red-200" : "bg-slate-50"}`}
              >
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  <ColorDot color={p.color} />
                  <span className="truncate">{p.name}</span>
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
        <ul className="mt-2 space-y-0.5 text-xs text-slate-500">
          {TREASURE_KINDS.map((k) => (
            <li key={k}>
              {TREASURE_META[k].icon} <b>{TREASURE_META[k].name}</b>: {TREASURE_META[k].desc}
            </li>
          ))}
        </ul>
      </section>

      {/* Tuỳ chọn */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-1 font-semibold">Tuỳ chọn</h2>
        <Toggle
          label="Cả nhóm bấm 👍 / 👎 để chấm thử thách"
          checked={lixi.voting}
          onChange={(v) => setLixi((l) => ({ ...l, voting: v }))}
        />
        <Toggle label="Âm thanh" checked={lixi.sound} onChange={(v) => setLixi((l) => ({ ...l, sound: v }))} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => setDeckOpen(true)} className="h-11 rounded-xl bg-slate-100 text-sm font-semibold active:bg-slate-200">
            🃏 Xem bộ thẻ
          </button>
          <button onClick={() => setResetOpen(true)} className="h-11 rounded-xl bg-slate-100 text-sm font-semibold text-red-600 active:bg-slate-200">
            ↺ Chơi lại từ đầu
          </button>
        </div>
      </section>

      {/* Nhật ký */}
      <section>
        <h2 className="mb-2 text-lg font-bold">Các lượt đã quay</h2>
        {lixi.log.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có lượt nào.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {lixi.log.map((l) => {
              const c = CARD_BY_ID.get(l.cardId);
              const p = byId.get(l.playerId);
              if (!c) return null;
              const meta = TYPE_META[c.type];
              return (
                <li key={l.id} className="rounded-xl bg-white px-3 py-2 text-sm shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      {p && <ColorDot color={p.color} />}
                      <span className="truncate">{p?.name ?? "?"}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-400">{formatDateTime(l.at)}</span>
                  </div>
                  <div>
                    <span className={`font-semibold ${meta.text}`}>
                      {meta.icon} {c.title}
                    </span>
                    {l.note && <span className="text-slate-500"> · {l.note}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {card && (
        <LixiReveal
          key={String(spin?.key)}
          card={card}
          opened={opened}
          player={current}
          players={players}
          treasures={lixi.treasures}
          voting={lixi.voting}
          sound={lixi.sound}
          canAct
          onTear={() => setOpened(true)}
          onResolve={onResolve}
          timerStartAt={timerStartAt}
          onStartTimer={() => setTimerStartAt(Date.now())}
          votes={votes}
          onVote={(v) => setVotes((x) => (v === 1 ? { ...x, up: x.up + 1 } : { ...x, down: x.down + 1 }))}
          oneVotePerPerson={false}
        />
      )}

      <Modal
        open={resetOpen}
        title="Chơi lại từ đầu?"
        onClose={() => setResetOpen(false)}
        actions={[
          {
            label: "Xoá bảo vật và nhật ký",
            variant: "danger",
            onClick: () => {
              setLixi((l) => ({ ...initialLixi(), voting: l.voting, sound: l.sound }));
              setResetOpen(false);
            },
          },
          { label: "Huỷ", onClick: () => setResetOpen(false) },
        ]}
      >
        <p className="text-slate-700">Mọi bảo vật trong túi và các lượt đã quay sẽ bị xoá. Lượt quay quay về người đầu tiên.</p>
      </Modal>

      <Modal open={deckOpen} title="Bộ thẻ lì xì" onClose={() => setDeckOpen(false)} full>
        <DeckList />
      </Modal>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-3">
      <span className="text-[15px]">{label}</span>
      <button
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition ${checked ? "bg-emerald-500" : "bg-slate-300"}`}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-7" : "left-1"}`} />
      </button>
    </div>
  );
}

function DeckList() {
  const groups = (["thuong", "phat", "thuThach", "dacBiet"] as const).map((t) => ({
    type: t,
    cards: Array.from(CARD_BY_ID.values()).filter((c) => c.type === t),
  }));
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <div key={g.type}>
          <h3 className={`mb-1.5 font-bold ${TYPE_META[g.type].text}`}>
            {TYPE_META[g.type].icon} {TYPE_META[g.type].label} ({g.cards.length})
          </h3>
          <ul className="flex flex-col gap-1.5">
            {g.cards.map((c) => (
              <li key={c.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <div className="flex justify-between gap-2 font-semibold">
                  <span>{c.title}</span>
                  <span className={`shrink-0 text-xs ${c.rarity === "cucHiem" ? "text-amber-600" : c.rarity === "hiem" ? "text-sky-600" : "text-slate-400"}`}>
                    {c.rarity === "cucHiem" ? "★★★ Cực hiếm" : c.rarity === "hiem" ? "★★ Hiếm" : "★ Thường"}
                  </span>
                </div>
                <p className="text-slate-600">{c.text}</p>
                {c.failText && <p className="text-xs text-red-600">Không đạt: {c.failText}</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
