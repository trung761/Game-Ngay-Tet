"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Player, TreasureKind, Treasures } from "@/lib/types";
import {
  RARITY_META,
  TREASURE_META,
  TYPE_META,
  addTreasure,
  countTreasures,
  penaltyOptions,
  spendTreasure,
  stealTreasure,
  swapTreasures,
  treasuresOf,
  type LixiCard,
} from "@/lib/lixi";
import { chime, rip, tick, vibrate } from "@/lib/sound";

export type RevealResult = {
  treasures: Record<string, Treasures>;
  note: string;
  extraTurn: boolean;
  reverse: boolean;
};

type Phase = "zoom" | "gold" | "ready" | "torn" | "card";

const SPARKLES = [
  { top: "-6%", left: "8%", delay: "0s", size: "28px" },
  { top: "10%", left: "88%", delay: "0.3s", size: "22px" },
  { top: "45%", left: "-8%", delay: "0.6s", size: "26px" },
  { top: "70%", left: "92%", delay: "0.15s", size: "30px" },
  { top: "92%", left: "20%", delay: "0.45s", size: "20px" },
  { top: "-4%", left: "60%", delay: "0.9s", size: "18px" },
  { top: "30%", left: "50%", delay: "0.75s", size: "16px" },
];

export function LixiReveal({
  card,
  player,
  players,
  treasures: initialTreasures,
  voting,
  sound,
  onFinish,
}: {
  card: LixiCard;
  player: Player;
  players: Player[];
  treasures: Record<string, Treasures>;
  voting: boolean;
  sound: boolean;
  onFinish: (r: RevealResult) => void;
}) {
  const ultra = card.rarity === "cucHiem";
  const [phase, setPhase] = useState<Phase>("zoom");
  const [drag, setDrag] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase(ultra ? "gold" : "ready"), 650);
    const t2 = ultra
      ? window.setTimeout(() => {
          setPhase("ready");
        }, 650 + 1900)
      : 0;
    if (ultra && sound) window.setTimeout(() => chime([523, 659, 784, 1047, 1319], 0.12, 0.15), 700);
    if (ultra) window.setTimeout(() => vibrate([40, 60, 40, 60, 80]), 700);
    return () => {
      window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
    };
  }, [ultra, sound]);

  function tear() {
    if (phase !== "ready") return;
    if (sound) rip();
    vibrate(25);
    setPhase("torn");
    window.setTimeout(() => {
      setPhase("card");
      window.setTimeout(() => {
        setFlipped(true);
        if (sound) window.setTimeout(() => chime(card.type === "phat" ? [523, 415, 330] : undefined), 350);
      }, 80);
    }, 450);
  }

  function onDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (phase !== "ready") return;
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
    if (drag < -70) tear();
    setDrag(0);
  }

  const goldBody = ultra && phase !== "zoom";

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-black/75 px-4 py-6 backdrop-blur-sm">
      <div className="mb-3 text-center text-white">
        <div className="text-sm opacity-80">Lượt của</div>
        <div className="text-xl font-bold" style={{ color: lighten(player.color) }}>
          {player.name}
        </div>
      </div>

      {phase !== "card" ? (
        <div className="flex flex-col items-center">
          <div
            className={`relative h-[300px] w-[220px] touch-none select-none ${phase === "zoom" ? "anim-zoom-in" : ""} ${
              phase === "gold" ? "anim-wobble" : ""
            }`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ transform: drag ? `translateY(${drag * 0.25}px)` : undefined }}
          >
            {/* Thân bao */}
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
            {/* Nắp bao: kéo lên để xé */}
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
            {ultra &&
              phase !== "zoom" &&
              phase !== "torn" &&
              SPARKLES.map((s, i) => (
                <span key={i} className="sparkle" style={{ top: s.top, left: s.left, animationDelay: s.delay, fontSize: s.size }}>
                  ✨
                </span>
              ))}
          </div>

          <div className="mt-6 h-16 text-center text-white">
            {phase === "gold" && <div className="animate-pulse text-lg font-bold text-yellow-300">Bao cực hiếm xuất hiện!</div>}
            {phase === "ready" && (
              <>
                <div className="anim-nudge text-2xl">☝️</div>
                <div className="font-semibold">Vuốt lên để xé bao</div>
                <button onClick={tear} className="mt-1 text-sm text-white/70 underline">
                  hoặc chạm vào đây
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <CardView card={card} flipped={flipped}>
          {flipped && (
            <Resolution
              card={card}
              player={player}
              players={players}
              initialTreasures={initialTreasures}
              voting={voting}
              sound={sound}
              onFinish={onFinish}
            />
          )}
        </CardView>
      )}
    </div>
  );
}

function lighten(hex: string): string {
  return `color-mix(in srgb, ${hex} 45%, white)`;
}

function CardView({ card, flipped, children }: { card: LixiCard; flipped: boolean; children: React.ReactNode }) {
  const meta = TYPE_META[card.type];
  const rar = RARITY_META[card.rarity];
  const ultra = card.rarity === "cucHiem";
  return (
    <div className="flex w-full max-w-sm flex-col items-center">
      <div className="flip-scene anim-rise-in h-[340px] w-[260px]">
        <div className="flip-card relative h-full w-full" style={{ transform: flipped ? "rotateY(0deg)" : "rotateY(180deg)" }}>
          {/* Mặt trước */}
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
          {/* Mặt sau */}
          <div className="flip-face flip-back absolute inset-0 flex items-center justify-center rounded-3xl border-4 border-yellow-400 bg-gradient-to-br from-red-600 to-red-900 text-6xl shadow-2xl">
            🧧
          </div>
        </div>
      </div>
      <div className="mt-4 w-full">{children}</div>
    </div>
  );
}

// ---------------- Xử lý kết quả từng loại thẻ ----------------

const btn = "h-14 w-full rounded-2xl text-lg font-bold active:scale-[0.98] transition";

function Resolution({
  card,
  player,
  players,
  initialTreasures,
  voting,
  sound,
  onFinish,
}: {
  card: LixiCard;
  player: Player;
  players: Player[];
  initialTreasures: Record<string, Treasures>;
  voting: boolean;
  sound: boolean;
  onFinish: (r: RevealResult) => void;
}) {
  const finish = (treasures: Record<string, Treasures>, note: string, extra: Partial<RevealResult> = {}) =>
    onFinish({ treasures, note, extraTurn: false, reverse: false, ...extra });

  if (card.type === "thuong") return <RewardFlow player={player} treasures={initialTreasures} onDone={finish} />;
  if (card.type === "phat")
    return <PenaltyFlow player={player} players={players} treasures={initialTreasures} penaltyText={null} onDone={finish} />;
  if (card.type === "thuThach")
    return <ChallengeFlow card={card} player={player} players={players} treasures={initialTreasures} voting={voting} sound={sound} onDone={finish} />;
  return <SpecialFlow card={card} player={player} players={players} treasures={initialTreasures} onDone={finish} />;
}

type Done = (treasures: Record<string, Treasures>, note: string, extra?: Partial<RevealResult>) => void;

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="anim-rise-in rounded-3xl bg-white p-4 text-slate-800 shadow-xl">{children}</div>;
}

function RewardFlow({ player, treasures, onDone }: { player: Player; treasures: Record<string, Treasures>; onDone: Done }) {
  const has = treasuresOf(treasures, player.id).nhanDoi > 0;
  const [doubled, setDoubled] = useState(false);
  if (has && !doubled) {
    return (
      <Panel>
        <p className="mb-3 text-center font-semibold">
          {TREASURE_META.nhanDoi.icon} Bạn đang giữ <b>Bùa nhân đôi</b>. Dùng để nhận thưởng gấp đôi?
        </p>
        <div className="flex flex-col gap-2">
          <button className={`${btn} gold-shimmer text-red-900`} onClick={() => setDoubled(true)}>
            ✨ Dùng bùa: thưởng ×2
          </button>
          <button className={`${btn} bg-slate-100`} onClick={() => onDone(treasures, "Nhận thưởng")}>
            Để dành, nhận thưởng thường
          </button>
        </div>
      </Panel>
    );
  }
  return (
    <Panel>
      {doubled && <p className="mb-3 text-center text-lg font-black text-amber-600">✨ NHÂN ĐÔI! Thực hiện phần thưởng 2 lần.</p>}
      <button
        className={`${btn} bg-emerald-600 text-white`}
        onClick={() => (doubled ? onDone(spendTreasure(treasures, player.id, "nhanDoi"), "Thưởng ×2 (Bùa nhân đôi)") : onDone(treasures, "Nhận thưởng"))}
      >
        Xong, lượt tiếp →
      </button>
    </Panel>
  );
}

function PlayerChips({ players, exclude, onPick, filter }: { players: Player[]; exclude: string; onPick: (p: Player) => void; filter?: (p: Player) => boolean }) {
  const list = players.filter((p) => p.id !== exclude && (filter ? filter(p) : true));
  if (list.length === 0) return <p className="text-center text-sm text-slate-500">Không có ai phù hợp.</p>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {list.map((p) => (
        <button
          key={p.id}
          onClick={() => onPick(p)}
          className="h-12 truncate rounded-xl border-2 px-2 font-semibold active:scale-[0.98]"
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
  penaltyText,
  onDone,
  notePrefix = "",
}: {
  player: Player;
  players: Player[];
  treasures: Record<string, Treasures>;
  penaltyText: string | null;
  onDone: Done;
  notePrefix?: string;
}) {
  const opts = penaltyOptions(treasuresOf(treasures, player.id));
  const [choosing, setChoosing] = useState(false);
  const [result, setResult] = useState<{ text: string; treasures: Record<string, Treasures>; note: string } | null>(null);

  if (result) {
    return (
      <Panel>
        <p className="mb-3 text-center text-lg font-bold">{result.text}</p>
        <button className={`${btn} bg-slate-800 text-white`} onClick={() => onDone(result.treasures, result.note)}>
          Xong, lượt tiếp →
        </button>
      </Panel>
    );
  }

  if (choosing) {
    return (
      <Panel>
        <p className="mb-3 text-center font-semibold">🔄 Chuyển hình phạt cho ai?</p>
        <PlayerChips
          players={players}
          exclude={player.id}
          onPick={(p) =>
            setResult({
              text: `🔄 ${p.name} phải chịu phạt thay ${player.name}!`,
              treasures: spendTreasure(treasures, player.id, "chuyenHoa"),
              note: `${notePrefix}Chuyển hoạ sang ${p.name}`,
            })
          }
        />
        <button className="mt-3 w-full text-sm text-slate-500 underline" onClick={() => setChoosing(false)}>
          Quay lại
        </button>
      </Panel>
    );
  }

  return (
    <Panel>
      {penaltyText && (
        <p className="mb-3 rounded-xl bg-red-50 p-3 text-center font-semibold text-red-700">Hình phạt: {penaltyText}</p>
      )}
      {opts.length > 0 && (
        <p className="mb-3 text-center font-semibold">Bạn đang giữ bảo vật. Có muốn dùng không?</p>
      )}
      <div className="flex flex-col gap-2">
        {opts.includes("kimBai") && (
          <button
            className={`${btn} gold-shimmer text-red-900`}
            onClick={() =>
              setResult({
                text: `🛡️ ${player.name} giơ Kim bài: miễn phạt!`,
                treasures: spendTreasure(treasures, player.id, "kimBai"),
                note: `${notePrefix}Dùng Kim bài miễn phạt`,
              })
            }
          >
            🛡️ Dùng Kim bài miễn phạt
          </button>
        )}
        {opts.includes("chuyenHoa") && (
          <button className={`${btn} bg-violet-600 text-white`} onClick={() => setChoosing(true)}>
            🔄 Dùng Chuyển hoạ
          </button>
        )}
        <button className={`${btn} bg-red-600 text-white`} onClick={() => onDone(treasures, `${notePrefix}Chịu phạt`)}>
          {opts.length ? "Không dùng, chịu phạt" : "Chịu phạt, lượt tiếp →"}
        </button>
      </div>
    </Panel>
  );
}

function ChallengeFlow({
  card,
  player,
  players,
  treasures,
  voting,
  sound,
  onDone,
}: {
  card: LixiCard;
  player: Player;
  players: Player[];
  treasures: Record<string, Treasures>;
  voting: boolean;
  sound: boolean;
  onDone: Done;
}) {
  const total = card.seconds ?? 30;
  const [stage, setStage] = useState<"idle" | "running" | "judge" | "failed">("idle");
  const [left, setLeft] = useState(total);
  const [up, setUp] = useState(0);
  const [down, setDown] = useState(0);

  useEffect(() => {
    if (stage !== "running") return;
    const end = Date.now() + left * 1000;
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft((prev) => {
        if (s !== prev && s <= 5 && s > 0 && sound) tick(0.3);
        return s;
      });
      if (s <= 0) {
        window.clearInterval(id);
        if (sound) chime([880, 660, 440], 0.15);
        vibrate([200, 100, 200]);
        setStage("judge");
      }
    }, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  if (stage === "failed") {
    return <PenaltyFlow player={player} players={players} treasures={treasures} penaltyText={card.failText ?? "Uống một ngụm."} onDone={onDone} notePrefix="Thử thách không đạt: " />;
  }

  const pct = (left / total) * 100;

  if (stage === "idle" || stage === "running") {
    return (
      <Panel>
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
        {stage === "idle" ? (
          <button className={`${btn} bg-blue-600 text-white`} onClick={() => setStage("running")}>
            ▶ Bắt đầu đếm ngược
          </button>
        ) : (
          <button className={`${btn} bg-slate-800 text-white`} onClick={() => setStage("judge")}>
            Xong sớm
          </button>
        )}
      </Panel>
    );
  }

  // Chấm điểm
  if (voting) {
    const passed = up >= down;
    return (
      <Panel>
        <p className="mb-2 text-center font-semibold">Cả nhóm chấm: mỗi người bấm một lần</p>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setUp(up + 1);
              vibrate(10);
            }}
            className="flex h-24 flex-col items-center justify-center rounded-2xl bg-emerald-100 text-4xl active:scale-95"
          >
            👍<span className="text-xl font-black text-emerald-700">{up}</span>
          </button>
          <button
            onClick={() => {
              setDown(down + 1);
              vibrate(10);
            }}
            className="flex h-24 flex-col items-center justify-center rounded-2xl bg-red-100 text-4xl active:scale-95"
          >
            👎<span className="text-xl font-black text-red-700">{down}</span>
          </button>
        </div>
        <button
          disabled={up + down === 0}
          className={`${btn} ${passed ? "bg-emerald-600" : "bg-red-600"} text-white disabled:bg-slate-300`}
          onClick={() => (passed ? onDone(treasures, `Thử thách: đạt (👍${up} 👎${down})`) : setStage("failed"))}
        >
          {up + down === 0 ? "Chờ mọi người bấm…" : passed ? `Chốt: ĐẠT (${up}–${down})` : `Chốt: KHÔNG ĐẠT (${up}–${down})`}
        </button>
      </Panel>
    );
  }

  return (
    <Panel>
      <p className="mb-3 text-center font-semibold">Thử thách có hoàn thành không?</p>
      <div className="grid grid-cols-2 gap-2">
        <button className={`${btn} bg-emerald-600 text-white`} onClick={() => onDone(treasures, "Thử thách: đạt")}>
          ✅ Đạt
        </button>
        <button className={`${btn} bg-red-600 text-white`} onClick={() => setStage("failed")}>
          ❌ Không đạt
        </button>
      </div>
    </Panel>
  );
}

function SpecialFlow({
  card,
  player,
  players,
  treasures,
  onDone,
}: {
  card: LixiCard;
  player: Player;
  players: Player[];
  treasures: Record<string, Treasures>;
  onDone: Done;
}) {
  const [msg, setMsg] = useState<{ text: string; treasures: Record<string, Treasures>; note: string; extra?: Partial<RevealResult> } | null>(null);

  if (msg) {
    return (
      <Panel>
        <p className="mb-3 text-center text-lg font-bold">{msg.text}</p>
        <button className={`${btn} bg-violet-600 text-white`} onClick={() => onDone(msg.treasures, msg.note, msg.extra)}>
          {msg.extra?.extraTurn ? "Quay tiếp →" : "Xong, lượt tiếp →"}
        </button>
      </Panel>
    );
  }

  switch (card.effect) {
    case "treasure": {
      const kind = card.treasure as TreasureKind;
      const m = TREASURE_META[kind];
      return (
        <Panel>
          <p className="mb-3 text-center text-lg font-bold">
            {m.icon} {m.name} đã vào túi của {player.name}!
          </p>
          <button className={`${btn} bg-violet-600 text-white`} onClick={() => onDone(addTreasure(treasures, player.id, kind), `Nhận ${m.name}`)}>
            Cất vào túi →
          </button>
        </Panel>
      );
    }
    case "allTreasures": {
      let t = treasures;
      for (const k of ["kimBai", "nhanDoi", "chuyenHoa"] as TreasureKind[]) t = addTreasure(t, player.id, k);
      return (
        <Panel>
          <p className="mb-3 text-center text-lg font-bold">🛡️ ✨ 🔄 Nhận đủ ba bảo vật!</p>
          <button className={`${btn} gold-shimmer text-red-900`} onClick={() => onDone(t, "Nhận cả ba bảo vật")}>
            Cất hết vào túi →
          </button>
        </Panel>
      );
    }
    case "swapTreasures":
      return (
        <Panel>
          <p className="mb-3 text-center font-semibold">Đổi toàn bộ bảo vật với ai?</p>
          <PlayerChips
            players={players}
            exclude={player.id}
            onPick={(p) =>
              setMsg({
                text: `🔀 ${player.name} và ${p.name} đã đổi vận cho nhau!`,
                treasures: swapTreasures(treasures, player.id, p.id),
                note: `Đổi vận với ${p.name}`,
              })
            }
          />
          <button className="mt-3 w-full text-sm text-slate-500 underline" onClick={() => onDone(treasures, "Không đổi vận")}>
            Không đổi
          </button>
        </Panel>
      );
    case "stealTreasure": {
      const anyone = players.some((p) => p.id !== player.id && countTreasures(treasuresOf(treasures, p.id)) > 0);
      if (!anyone) {
        return (
          <Panel>
            <p className="mb-3 text-center font-semibold">Chưa ai có bảo vật để cướp. Lộc để dành lần sau!</p>
            <button className={`${btn} bg-violet-600 text-white`} onClick={() => onDone(treasures, "Cướp lộc: không ai có bảo vật")}>
              Lượt tiếp →
            </button>
          </Panel>
        );
      }
      return (
        <Panel>
          <p className="mb-3 text-center font-semibold">Cướp lộc của ai?</p>
          <PlayerChips
            players={players}
            exclude={player.id}
            filter={(p) => countTreasures(treasuresOf(treasures, p.id)) > 0}
            onPick={(p) => {
              const r = stealTreasure(treasures, p.id, player.id);
              const m = r.kind ? TREASURE_META[r.kind] : null;
              setMsg({
                text: m ? `🫳 ${player.name} cướp được ${m.icon} ${m.name} của ${p.name}!` : "Không cướp được gì.",
                treasures: r.treasures,
                note: m ? `Cướp ${m.name} của ${p.name}` : "Cướp lộc hụt",
              });
            }}
          />
        </Panel>
      );
    }
    case "extraTurn":
      return (
        <Panel>
          <button className={`${btn} bg-violet-600 text-white`} onClick={() => onDone(treasures, "Quay thêm lượt", { extraTurn: true })}>
            🔁 Quay thêm lượt →
          </button>
        </Panel>
      );
    case "reverse":
      return (
        <Panel>
          <button className={`${btn} bg-violet-600 text-white`} onClick={() => onDone(treasures, "Đảo chiều lượt chơi", { reverse: true })}>
            ↩️ Đảo chiều, lượt tiếp →
          </button>
        </Panel>
      );
    default:
      return (
        <Panel>
          <button className={`${btn} bg-violet-600 text-white`} onClick={() => onDone(treasures, "")}>
            Lượt tiếp →
          </button>
        </Panel>
      );
  }
}
