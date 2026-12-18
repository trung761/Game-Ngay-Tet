"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Player, Treasures } from "@/lib/types";
import {
  RARITY_META,
  TREASURE_META,
  TYPE_META,
  countTreasures,
  penaltyOptions,
  treasuresOf,
  type LixiCard,
  type ResolveChoice,
} from "@/lib/lixi";
import { chime, rip, tick, vibrate } from "@/lib/sound";

type Phase = "zoom" | "ready" | "opening" | "gold" | "torn" | "card";

const SPARKLES = [
  { top: "-6%", left: "8%", delay: "0s", size: "28px" },
  { top: "10%", left: "88%", delay: "0.3s", size: "22px" },
  { top: "45%", left: "-8%", delay: "0.6s", size: "26px" },
  { top: "70%", left: "92%", delay: "0.15s", size: "30px" },
  { top: "92%", left: "20%", delay: "0.45s", size: "20px" },
  { top: "-4%", left: "60%", delay: "0.9s", size: "18px" },
  { top: "30%", left: "50%", delay: "0.75s", size: "16px" },
];

export type Votes = { up: number; down: number; mine: 1 | -1 | null };

export type LixiRevealProps = {
  /** Thẻ trong bao. Online: null cho tới khi server mở bao. */
  card: LixiCard | null;
  /** Bao đã được xé (một máy: sau khi vuốt; online: server đã mở). */
  opened: boolean;
  /** Vào muộn: bỏ qua hiệu ứng, hiện thẳng thẻ. */
  skipIntro?: boolean;
  player: Player;
  players: Player[];
  treasures: Record<string, Treasures>;
  voting: boolean;
  sound: boolean;
  /** Máy này là người quay (được xé bao và chọn). */
  canAct: boolean;
  busy?: boolean;
  onTear: () => void;
  onResolve: (choice: ResolveChoice) => void;
  /** Đồng hồ thử thách: mốc bắt đầu (giờ của máy này), null nếu chưa bấm. */
  timerStartAt: number | null;
  onStartTimer: () => void;
  votes: Votes;
  onVote: (v: 1 | -1) => void;
  /** Online: mỗi người một phiếu. Một máy: bấm bao nhiêu lần cũng được. */
  oneVotePerPerson: boolean;
};

export function LixiReveal(props: LixiRevealProps) {
  const { card, opened, player, sound, canAct } = props;
  const [phase, setPhase] = useState<Phase>(props.skipIntro && opened ? "card" : "zoom");
  const [drag, setDrag] = useState(0);
  const [flipped, setFlipped] = useState(Boolean(props.skipIntro && opened));
  const startY = useRef<number | null>(null);
  const ultra = card?.rarity === "cucHiem";

  useEffect(() => {
    if (phase !== "zoom") return;
    const t = window.setTimeout(() => setPhase("ready"), 650);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Khi đã có thẻ và bao đã được xé: (vàng kim nếu cực hiếm) → xé → lật thẻ.
  useEffect(() => {
    if (!opened || !card) return;
    if (phase !== "ready" && phase !== "opening") return;
    if (ultra) {
      setPhase("gold");
      if (sound) chime([523, 659, 784, 1047, 1319], 0.12, 0.15);
      vibrate([40, 60, 40, 60, 80]);
      const t = window.setTimeout(() => tearNow(), 1900);
      return () => window.clearTimeout(t);
    }
    tearNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, card, phase]);

  function tearNow() {
    if (sound) rip();
    vibrate(25);
    setPhase("torn");
    window.setTimeout(() => {
      setPhase("card");
      window.setTimeout(() => {
        setFlipped(true);
        if (sound) window.setTimeout(() => chime(card?.type === "phat" ? [523, 415, 330] : undefined), 350);
      }, 80);
    }, 450);
  }

  function requestTear() {
    if (!canAct || phase !== "ready") return;
    setPhase("opening");
    props.onTear();
  }

  function onDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!canAct || phase !== "ready") return;
    startY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (startY.current == null) return;
    const dy = Math.min(0, e.clientY - startY.current);
    if (Math.floor(dy / 25) !== Math.floor(drag / 25) && sound) tick(0.08);
    setDrag(dy);
  }
  function onUp() {
    if (startY.current == null) return;
    startY.current = null;
    if (drag < -70) requestTear();
    setDrag(0);
  }

  const goldBody = ultra && (phase === "gold" || phase === "torn");

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-black/75 px-4 py-6 backdrop-blur-sm">
      <div className="mb-3 text-center text-white">
        <div className="text-sm opacity-80">Lượt của</div>
        <div className="text-xl font-bold" style={{ color: `color-mix(in srgb, ${player.color} 45%, white)` }}>
          {player.name}
        </div>
      </div>

      {phase !== "card" || !card ? (
        <div className="flex flex-col items-center">
          <div
            className={`relative h-[300px] w-[220px] touch-none select-none ${phase === "zoom" ? "anim-zoom-in" : ""} ${
              phase === "gold" ? "anim-wobble" : ""
            } ${phase === "opening" ? "animate-pulse" : ""}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ transform: drag ? `translateY(${drag * 0.25}px)` : undefined }}
          >
            <div
              className={`absolute inset-0 overflow-hidden rounded-2xl border-4 shadow-2xl ${
                goldBody ? "gold-shimmer border-yellow-200" : "border-yellow-400 bg-gradient-to-b from-red-500 to-red-800"
              } ${phase === "torn" ? "opacity-0 transition-opacity duration-300" : ""}`}
            >
              <div className="absolute inset-x-6 bottom-6 top-[46%] rounded-xl border-2 border-dashed border-yellow-300/60" />
              <div className={`absolute bottom-10 w-full text-center text-sm font-bold ${goldBody ? "text-red-800" : "text-yellow-200"}`}>
                {goldBody ? "✨ BAO CỰC HIẾM ✨" : "Cung chúc tân xuân"}
              </div>
            </div>
            <div
              className={`absolute inset-x-0 top-0 h-[44%] ${phase === "torn" ? "anim-flap-off" : ""}`}
              style={{ transform: phase === "torn" ? undefined : `translateY(${drag * 0.9}px) rotate(${drag * 0.08}deg)` }}
            >
              <div
                className={`h-full rounded-t-2xl border-4 border-b-0 ${
                  goldBody ? "gold-shimmer border-yellow-200" : "border-yellow-400 bg-gradient-to-b from-red-600 to-red-700"
                }`}
                style={{ clipPath: "polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)" }}
              />
              <div
                className={`absolute left-1/2 top-[58%] flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-4 text-xl font-black shadow-lg ${
                  goldBody ? "border-red-700 bg-red-600 text-yellow-200" : "border-red-800 bg-yellow-400 text-red-700"
                }`}
              >
                Lộc
              </div>
            </div>
            {phase === "gold" &&
              SPARKLES.map((s, i) => (
                <span key={i} className="sparkle" style={{ top: s.top, left: s.left, animationDelay: s.delay, fontSize: s.size }}>
                  ✨
                </span>
              ))}
          </div>

          <div className="mt-6 h-16 text-center text-white">
            {phase === "gold" && <div className="animate-pulse text-lg font-bold text-yellow-300">Bao cực hiếm xuất hiện!</div>}
            {phase === "opening" && <div className="opacity-80">Đang mở bao…</div>}
            {phase === "ready" &&
              (canAct ? (
                <>
                  <div className="anim-nudge text-2xl">☝️</div>
                  <div className="font-semibold">Vuốt lên để xé bao</div>
                  <button onClick={requestTear} className="mt-1 text-sm text-white/70 underline">
                    hoặc chạm vào đây
                  </button>
                </>
              ) : (
                <div className="opacity-90">{player.name} đang xé bao…</div>
              ))}
          </div>
        </div>
      ) : (
        <CardView card={card} flipped={flipped}>
          {flipped && <Resolution {...props} card={card} />}
        </CardView>
      )}
    </div>
  );
}

function CardView({ card, flipped, children }: { card: LixiCard; flipped: boolean; children: ReactNode }) {
  const meta = TYPE_META[card.type];
  const rar = RARITY_META[card.rarity];
  const ultra = card.rarity === "cucHiem";
  return (
    <div className="flex w-full max-w-sm flex-col items-center">
      <div className="flip-scene anim-rise-in h-[340px] w-[260px]">
        <div className="flip-card relative h-full w-full" style={{ transform: flipped ? "rotateY(0deg)" : "rotateY(180deg)" }}>
          <div
            className={`flip-face absolute inset-0 flex flex-col rounded-3xl bg-gradient-to-br p-5 text-white shadow-2xl ${meta.bg} ${
              ultra ? "ring-8 ring-yellow-300" : "ring-4 ring-white/40"
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs font-bold">
              <span className="whitespace-nowrap rounded-full bg-white/20 px-2.5 py-1">
                {meta.icon} {meta.label}
              </span>
              <span className={`whitespace-nowrap rounded-full px-2.5 py-1 ${ultra ? "gold-shimmer text-red-900" : "bg-white/20"}`}>
                {rar.stars} {rar.label}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-center text-center">
              <h3 className="mb-3 text-2xl font-black leading-tight drop-shadow">{card.title}</h3>
              <p className="text-[17px] leading-snug">{card.text}</p>
              {card.seconds && <p className="mt-3 text-sm font-semibold opacity-90">⏱️ {card.seconds} giây</p>}
            </div>
          </div>
          <div className="flip-face flip-back absolute inset-0 flex items-center justify-center rounded-3xl border-4 border-yellow-400 bg-gradient-to-br from-red-600 to-red-900 text-6xl shadow-2xl">
            🧧
          </div>
        </div>
      </div>
      <div className="mt-4 w-full">{children}</div>
    </div>
  );
}

// ---------------- Lựa chọn sau khi lật thẻ ----------------

const btn = "h-14 w-full rounded-2xl text-lg font-bold active:scale-[0.98] transition disabled:opacity-50";

function Panel({ children }: { children: ReactNode }) {
  return <div className="anim-rise-in rounded-3xl bg-white p-4 text-slate-800 shadow-xl">{children}</div>;
}

function Waiting({ name }: { name: string }) {
  return (
    <Panel>
      <p className="text-center font-semibold text-slate-600">
        <span className="animate-pulse">⏳</span> {name} đang chọn…
      </p>
    </Panel>
  );
}

function Resolution(props: LixiRevealProps & { card: LixiCard }) {
  const { card } = props;
  if (card.type === "thuThach") return <ChallengeFlow {...props} />;
  if (!props.canAct) return <Waiting name={props.player.name} />;
  if (card.type === "thuong") return <RewardFlow {...props} />;
  if (card.type === "phat") return <PenaltyFlow {...props} base={{}} penaltyText={null} />;
  return <SpecialFlow {...props} />;
}

function RewardFlow({ player, treasures, busy, onResolve }: LixiRevealProps) {
  const has = treasuresOf(treasures, player.id).nhanDoi > 0;
  if (!has) {
    return (
      <Panel>
        <button disabled={busy} className={`${btn} bg-emerald-600 text-white`} onClick={() => onResolve({})}>
          Xong, lượt tiếp →
        </button>
      </Panel>
    );
  }
  return (
    <Panel>
      <p className="mb-3 text-center font-semibold">
        {TREASURE_META.nhanDoi.icon} Bạn đang giữ <b>Bùa nhân đôi</b>. Dùng để nhận thưởng gấp đôi?
      </p>
      <div className="flex flex-col gap-2">
        <button disabled={busy} className={`${btn} gold-shimmer text-red-900`} onClick={() => onResolve({ useTreasure: "nhanDoi" })}>
          ✨ Dùng bùa: thưởng ×2
        </button>
        <button disabled={busy} className={`${btn} bg-slate-100`} onClick={() => onResolve({})}>
          Để dành, nhận thưởng thường
        </button>
      </div>
    </Panel>
  );
}

function PlayerChips({
  players,
  exclude,
  onPick,
  filter,
  disabled,
}: {
  players: Player[];
  exclude: string;
  onPick: (p: Player) => void;
  filter?: (p: Player) => boolean;
  disabled?: boolean;
}) {
  const list = players.filter((p) => p.id !== exclude && (filter ? filter(p) : true));
  if (list.length === 0) return <p className="text-center text-sm text-slate-500">Không có ai phù hợp.</p>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {list.map((p) => (
        <button
          key={p.id}
          disabled={disabled}
          onClick={() => onPick(p)}
          className="h-12 truncate rounded-xl border-2 px-2 font-semibold active:scale-[0.98] disabled:opacity-50"
          style={{ borderColor: p.color, color: p.color }}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}

/** Bị phạt: nếu đang giữ Kim bài hoặc Chuyển hoạ thì hỏi có dùng không. */
function PenaltyFlow({
  player,
  players,
  treasures,
  busy,
  onResolve,
  base,
  penaltyText,
}: LixiRevealProps & { base: ResolveChoice; penaltyText: string | null }) {
  const opts = penaltyOptions(treasuresOf(treasures, player.id));
  const [choosing, setChoosing] = useState(false);

  if (choosing) {
    return (
      <Panel>
        <p className="mb-3 text-center font-semibold">🔄 Chuyển hình phạt cho ai?</p>
        <PlayerChips
          players={players}
          exclude={player.id}
          disabled={busy}
          onPick={(p) => onResolve({ ...base, useTreasure: "chuyenHoa", target: p.id })}
        />
        <button className="mt-3 w-full text-sm text-slate-500 underline" onClick={() => setChoosing(false)}>
          Quay lại
        </button>
      </Panel>
    );
  }

  return (
    <Panel>
      {penaltyText && <p className="mb-3 rounded-xl bg-red-50 p-3 text-center font-semibold text-red-700">Hình phạt: {penaltyText}</p>}
      {opts.length > 0 && <p className="mb-3 text-center font-semibold">Bạn đang giữ bảo vật. Có muốn dùng không?</p>}
      <div className="flex flex-col gap-2">
        {opts.includes("kimBai") && (
          <button disabled={busy} className={`${btn} gold-shimmer text-red-900`} onClick={() => onResolve({ ...base, useTreasure: "kimBai" })}>
            🛡️ Dùng Kim bài miễn phạt
          </button>
        )}
        {opts.includes("chuyenHoa") && (
          <button disabled={busy} className={`${btn} bg-violet-600 text-white`} onClick={() => setChoosing(true)}>
            🔄 Dùng Chuyển hoạ
          </button>
        )}
        <button disabled={busy} className={`${btn} bg-red-600 text-white`} onClick={() => onResolve(base)}>
          {opts.length ? "Không dùng, chịu phạt" : "Chịu phạt, lượt tiếp →"}
        </button>
      </div>
    </Panel>
  );
}

function useCountdown(startAt: number | null, total: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startAt == null) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [startAt]);
  if (startAt == null) return total;
  return Math.max(0, Math.ceil((startAt + total * 1000 - now) / 1000));
}

function ChallengeFlow(props: LixiRevealProps & { card: LixiCard }) {
  const { card, player, canAct, voting, sound, busy, timerStartAt, onStartTimer, votes, onVote, oneVotePerPerson, onResolve } = props;
  const total = card.seconds ?? 30;
  const left = useCountdown(timerStartAt, total);
  const [doneEarly, setDoneEarly] = useState(false);
  const [failed, setFailed] = useState(false);
  const lastLeft = useRef(left);

  useEffect(() => {
    if (timerStartAt == null || left === lastLeft.current) return;
    lastLeft.current = left;
    if (left <= 5 && left > 0 && sound) tick(0.3);
    if (left === 0) {
      if (sound) chime([880, 660, 440], 0.15);
      vibrate([200, 100, 200]);
    }
  }, [left, timerStartAt, sound]);

  if (failed && canAct) {
    return <PenaltyFlow {...props} base={{ challenge: "fail" }} penaltyText={card.failText ?? "Uống một ngụm."} />;
  }

  const judging = doneEarly || (timerStartAt != null && left === 0);
  const pct = (left / total) * 100;

  const timer = (
    <div className="mb-3 flex items-center justify-center">
      <div
        className="flex h-28 w-28 items-center justify-center rounded-full"
        style={{ background: `conic-gradient(${left <= 5 ? "#dc2626" : "#2563eb"} ${pct}%, #e2e8f0 0)` }}
      >
        <div className={`flex h-[92px] w-[92px] items-center justify-center rounded-full bg-white text-4xl font-black tabular-nums ${left <= 5 ? "text-red-600" : ""}`}>
          {left}
        </div>
      </div>
    </div>
  );

  const voteBox = voting && (
    <div className="mb-3 grid grid-cols-2 gap-2">
      {([1, -1] as const).map((v) => {
        const mine = votes.mine === v;
        return (
          <button
            key={v}
            disabled={oneVotePerPerson && (votes.mine != null || canAct)}
            onClick={() => {
              onVote(v);
              vibrate(10);
            }}
            className={`flex h-24 flex-col items-center justify-center rounded-2xl text-4xl active:scale-95 disabled:opacity-60 ${
              v === 1 ? "bg-emerald-100" : "bg-red-100"
            } ${mine ? "ring-4 ring-slate-800" : ""}`}
          >
            {v === 1 ? "👍" : "👎"}
            <span className={`text-xl font-black ${v === 1 ? "text-emerald-700" : "text-red-700"}`}>{v === 1 ? votes.up : votes.down}</span>
          </button>
        );
      })}
    </div>
  );

  if (!judging) {
    return (
      <Panel>
        {timer}
        {voting && timerStartAt != null && (
          <p className="mb-2 text-center text-sm text-slate-500">Mọi người chấm bằng 👍 / 👎 khi hết giờ.</p>
        )}
        {canAct ? (
          timerStartAt == null ? (
            <button disabled={busy} className={`${btn} bg-blue-600 text-white`} onClick={onStartTimer}>
              ▶ Bắt đầu đếm ngược
            </button>
          ) : (
            <button className={`${btn} bg-slate-800 text-white`} onClick={() => setDoneEarly(true)}>
              Xong sớm
            </button>
          )
        ) : (
          <p className="text-center font-semibold text-slate-600">
            {timerStartAt == null ? `Chờ ${player.name} bắt đầu…` : `${player.name} đang làm thử thách!`}
          </p>
        )}
        {voting && timerStartAt != null && !canAct && voteBox}
      </Panel>
    );
  }

  if (voting) {
    const passed = votes.up >= votes.down;
    const count = votes.up + votes.down;
    return (
      <Panel>
        <p className="mb-2 text-center font-semibold">
          {oneVotePerPerson ? (canAct ? "Mọi người đang chấm cho bạn…" : "Chấm trên máy của bạn: mỗi người một phiếu") : "Cả nhóm chấm: mỗi người bấm một lần"}
        </p>
        {voteBox}
        {canAct ? (
          <button
            disabled={count === 0 || busy}
            className={`${btn} ${passed ? "bg-emerald-600" : "bg-red-600"} text-white disabled:bg-slate-300`}
            onClick={() => (passed ? onResolve({ challenge: "pass" }) : setFailed(true))}
          >
            {count === 0 ? "Chờ mọi người bấm…" : passed ? `Chốt: ĐẠT (${votes.up}–${votes.down})` : `Chốt: KHÔNG ĐẠT (${votes.up}–${votes.down})`}
          </button>
        ) : (
          <p className="text-center text-sm text-slate-500">Chờ {player.name} chốt kết quả…</p>
        )}
      </Panel>
    );
  }

  if (!canAct) return <Waiting name={player.name} />;
  return (
    <Panel>
      <p className="mb-3 text-center font-semibold">Thử thách có hoàn thành không?</p>
      <div className="grid grid-cols-2 gap-2">
        <button disabled={busy} className={`${btn} bg-emerald-600 text-white`} onClick={() => onResolve({ challenge: "pass" })}>
          ✅ Đạt
        </button>
        <button disabled={busy} className={`${btn} bg-red-600 text-white`} onClick={() => setFailed(true)}>
          ❌ Không đạt
        </button>
      </div>
    </Panel>
  );
}

function SpecialFlow({ card, player, players, treasures, busy, onResolve }: LixiRevealProps & { card: LixiCard }) {
  const go = (label: string, choice: ResolveChoice = {}, cls = "bg-violet-600 text-white") => (
    <button disabled={busy} className={`${btn} ${cls}`} onClick={() => onResolve(choice)}>
      {label}
    </button>
  );
  switch (card.effect) {
    case "treasure": {
      const m = TREASURE_META[card.treasure!];
      return (
        <Panel>
          <p className="mb-3 text-center text-lg font-bold">
            {m.icon} {m.name} vào túi của {player.name}!
          </p>
          {go("Cất vào túi →")}
        </Panel>
      );
    }
    case "allTreasures":
      return (
        <Panel>
          <p className="mb-3 text-center text-lg font-bold">🛡️ ✨ 🔄 Nhận đủ ba bảo vật!</p>
          {go("Cất hết vào túi →", {}, "gold-shimmer text-red-900")}
        </Panel>
      );
    case "swapTreasures":
      return (
        <Panel>
          <p className="mb-3 text-center font-semibold">Đổi toàn bộ bảo vật với ai?</p>
          <PlayerChips players={players} exclude={player.id} disabled={busy} onPick={(p) => onResolve({ target: p.id })} />
          <button disabled={busy} className="mt-3 w-full text-sm text-slate-500 underline" onClick={() => onResolve({})}>
            Không đổi
          </button>
        </Panel>
      );
    case "stealTreasure": {
      const has = (p: Player) => countTreasures(treasuresOf(treasures, p.id)) > 0;
      if (!players.some((p) => p.id !== player.id && has(p))) {
        return (
          <Panel>
            <p className="mb-3 text-center font-semibold">Chưa ai có bảo vật để cướp. Lộc để dành lần sau!</p>
            {go("Lượt tiếp →")}
          </Panel>
        );
      }
      return (
        <Panel>
          <p className="mb-3 text-center font-semibold">Cướp lộc của ai?</p>
          <PlayerChips players={players} exclude={player.id} filter={has} disabled={busy} onPick={(p) => onResolve({ target: p.id })} />
        </Panel>
      );
    }
    case "extraTurn":
      return <Panel>{go("🔁 Quay thêm lượt →")}</Panel>;
    case "reverse":
      return <Panel>{go("↩️ Đảo chiều, lượt tiếp →")}</Panel>;
    default:
      return <Panel>{go("Lượt tiếp →")}</Panel>;
  }
}
