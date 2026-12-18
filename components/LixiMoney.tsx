"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Player } from "@/lib/types";
import {
  MAX_AMOUNT,
  MAX_COUNT,
  MAX_DENOMS,
  MIN_AMOUNT,
  budget,
  cleanDenoms,
  drawMoney,
  formatVnd,
  fullLeft,
  initialMoney,
  pickWish,
  remainingCount,
  sanitizeMoney,
  shortVnd,
  lixiSpeech,
  wishIndex,
  takeEnvelope,
  wheelSlots,
  DEFAULT_DENOMS,
  type Denom,
  type MoneyState,
} from "@/lib/lixi-money";
import { chime, rip, unlockAudio, vibrate } from "@/lib/sound";
import { chosenCloudVoice, cloudTtsEnabled, speak, speechPrefs, speechSupported, stopSpeaking } from "@/lib/speech";
import { lixiAudioUrl } from "@/lib/tts-voices";
import { formatDateTime } from "@/lib/session";
import { newId } from "@/lib/id";
import { LixiWheel, type WheelSpin } from "./LixiWheel";
import { ColorDot } from "./PlayerChip";

const KEY = "lixiMoney:v1";

type Result = { logId: string; amount: number; wish: string; name: string | null; color: string | null };

export function LixiMoney({ players, sound }: { players: Player[]; sound: boolean }) {
  const [s, setS] = useState<MoneyState>(initialMoney);
  const [loaded, setLoaded] = useState(false);
  const [spin, setSpin] = useState<(WheelSpin & { amount: number }) | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    try {
      setS(sanitizeMoney(JSON.parse(localStorage.getItem(KEY) ?? "null")));
    } catch {
      /* dữ liệu hỏng: dùng mặc định */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(s));
  }, [s, loaded]);

  const slots = wheelSlots(s.denoms);
  const labels = slots.map(shortVnd);
  const left = remainingCount(s);
  const current = players.length ? players[s.turn % players.length] : null;
  const given = s.log.reduce((sum, l) => sum + l.amount, 0);

  function startSpin() {
    if (spinning || result) return;
    if (sound) unlockAudio();
    const d = drawMoney(s);
    if (!d) return;
    setSpinning(true);
    setSpin({ key: Date.now(), slot: d.slot, startAt: Date.now(), duration: 4200 + Math.random() * 1200, amount: d.amount });
  }

  function onWheelDone() {
    const amount = spin?.amount;
    if (amount == null) return;
    window.setTimeout(() => {
      const wish = pickWish(amount, Math.random, s.log.slice(0, 5).map((l) => l.wish));
      const id = newId();
      setS((x) => ({
        ...takeEnvelope(x, amount),
        turn: x.turn + 1,
        log: [{ id, at: Date.now(), name: current?.name ?? null, amount, wish }, ...x.log].slice(0, 100),
      }));
      setResult({ logId: id, amount, wish, name: current?.name ?? null, color: current?.color ?? null });
      setSpinning(false);
    }, 350);
  }

  function changeWish() {
    if (!result) return;
    const wish = pickWish(result.amount, Math.random, [result.wish, ...s.log.slice(0, 5).map((l) => l.wish)]);
    setResult({ ...result, wish });
    setS((x) => ({ ...x, log: x.log.map((l) => (l.id === result.logId ? { ...l, wish } : l)) }));
  }

  /** Đổi danh sách mệnh giá; số bao còn lại đổi theo phần chênh lệch. */
  function setDenoms(next: Denom[]) {
    const clean = cleanDenoms(next);
    setS((x) => {
      const old = new Map(x.denoms.map((d) => [d.amount, d.count]));
      const leftNext: Record<string, number> = {};
      for (const d of clean) {
        const k = String(d.amount);
        const before = old.get(d.amount);
        leftNext[k] = before == null ? d.count : Math.max(0, Math.min(d.count, (x.left[k] ?? 0) + d.count - before));
      }
      return { ...x, denoms: clean, left: leftNext };
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl bg-gradient-to-br from-red-600 to-red-800 p-4 text-center text-white shadow-md">
        {current ? (
          <>
            <div className="text-sm opacity-80">Lượt nhận lì xì của</div>
            <div className="flex items-center justify-center gap-2 text-2xl font-black">
              <span className="inline-block h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: current.color }} />
              {current.name}
            </div>
          </>
        ) : (
          <div className="text-2xl font-black">🧧 Lì xì đầu năm</div>
        )}
        <div className="mt-1 text-xs opacity-80">
          {s.limited ? `Còn ${left} bao` : "Không giới hạn số bao"} · đã phát {s.log.length} bao ({formatVnd(given)})
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        {slots.length > 0 ? (
          <LixiWheel key={labels.join(",")} spin={spin} sound={sound} onDone={onWheelDone} labels={labels} />
        ) : (
          <p className="py-10 text-center text-slate-500">Chưa có mệnh giá nào. Thêm ở phần “Mệnh giá và số bao” bên dưới.</p>
        )}
        <button
          onClick={startSpin}
          disabled={spinning || left === 0}
          className="mt-4 h-16 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-xl font-black text-red-800 shadow-md active:scale-[0.98] disabled:opacity-60"
        >
          {spinning ? "Đang quay…" : left === 0 && slots.length > 0 ? "Hết bao rồi!" : "💵 QUAY MỆNH GIÁ"}
        </button>
        {left === 0 && slots.length > 0 && (
          <button
            onClick={() => setS((x) => ({ ...x, left: fullLeft(x.denoms) }))}
            className="mt-2 h-11 w-full rounded-xl bg-slate-100 text-sm font-semibold active:bg-slate-200"
          >
            ↺ Chuẩn bị lại đủ bao
          </button>
        )}
      </section>

      <DenomEditor s={s} setDenoms={setDenoms} setLimited={(v) => setS((x) => ({ ...x, limited: v, left: fullLeft(x.denoms) }))} />

      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setS((x) => ({ ...x, left: fullLeft(x.denoms), log: [], turn: 0 }))}
            className="h-11 rounded-xl bg-slate-100 text-sm font-semibold text-red-600 active:bg-slate-200"
          >
            ↺ Phát lại từ đầu
          </button>
          <button
            onClick={() => setDenoms(DEFAULT_DENOMS)}
            className="h-11 rounded-xl bg-slate-100 text-sm font-semibold active:bg-slate-200"
          >
            Mệnh giá mặc định
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Đã phát lì xì</h2>
        {s.log.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa phát bao nào.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {s.log.map((l) => {
              const p = players.find((x) => x.name === l.name);
              return (
                <li key={l.id} className="rounded-xl bg-white px-3 py-2 text-sm shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      {p && <ColorDot color={p.color} />}
                      <span className="truncate">{l.name ?? "Bao lì xì"}</span>
                      <span className="shrink-0 text-red-700">{formatVnd(l.amount)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-400">{formatDateTime(l.at)}</span>
                  </div>
                  <p className="text-slate-500">{l.wish}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {result && (
        <MoneyReveal
          key={result.logId}
          result={result}
          sound={sound}
          onChangeWish={changeWish}
          onClose={() => {
            stopSpeaking();
            setResult(null);
          }}
        />
      )}
    </div>
  );
}

function DenomEditor({
  s,
  setDenoms,
  setLimited,
}: {
  s: MoneyState;
  setDenoms: (d: Denom[]) => void;
  setLimited: (v: boolean) => void;
}) {
  const [input, setInput] = useState("");
  const thousands = Number(input.replace(/[^\d]/g, ""));
  const amount = thousands * 1000;
  const valid = amount >= MIN_AMOUNT && amount <= MAX_AMOUNT && s.denoms.length < MAX_DENOMS;
  const exists = s.denoms.some((d) => d.amount === amount);
  const total = s.denoms.reduce((n, d) => n + d.count, 0);

  function add() {
    if (!valid) return;
    setDenoms([...s.denoms, { amount, count: exists ? 1 : 2 }]);
    setInput("");
  }
  const setCount = (a: number, count: number) =>
    setDenoms(s.denoms.map((d) => (d.amount === a ? { ...d, count: Math.max(0, Math.min(MAX_COUNT, count)) } : d)));

  return (
    <section className="rounded-2xl bg-white p-3 shadow-sm">
      <h2 className="font-semibold">Mệnh giá và số bao</h2>
      <p className="mb-2 text-xs text-slate-500">
        {s.limited
          ? "Như chuẩn bị sẵn từng bao thật: quay ra bao nào thì bớt bao đó, hết là thôi."
          : "Số bao chỉ là tỉ lệ: mệnh giá nhiều bao thì dễ ra hơn, quay mãi không hết."}
      </p>
      <ul className="flex flex-col gap-1.5">
        {s.denoms.map((d) => (
          <li key={d.amount} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5">
            <span className="min-w-0 flex-1 font-semibold text-red-700">
              {formatVnd(d.amount)}
              {s.limited && <span className="ml-1.5 text-xs font-normal text-slate-500">còn {s.left[String(d.amount)] ?? 0}</span>}
            </span>
            <button
              aria-label={`Bớt một bao ${formatVnd(d.amount)}`}
              onClick={() => setCount(d.amount, d.count - 1)}
              className="h-9 w-9 rounded-lg bg-white text-lg font-bold shadow-sm active:bg-slate-100"
            >
              −
            </button>
            <span className="w-12 text-center text-sm tabular-nums">{d.count} bao</span>
            <button
              aria-label={`Thêm một bao ${formatVnd(d.amount)}`}
              onClick={() => setCount(d.amount, d.count + 1)}
              className="h-9 w-9 rounded-lg bg-white text-lg font-bold shadow-sm active:bg-slate-100"
            >
              +
            </button>
            <button
              aria-label={`Xoá mệnh giá ${formatVnd(d.amount)}`}
              onClick={() => setDenoms(s.denoms.filter((x) => x.amount !== d.amount))}
              className="h-9 w-9 rounded-lg text-slate-400 active:bg-slate-100"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-slate-200 px-3 focus-within:border-red-400">
          <input
            inputMode="numeric"
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="Mệnh giá mới, ví dụ 30"
            className="min-w-0 flex-1 bg-transparent text-base outline-none"
          />
          <span className="shrink-0 text-sm text-slate-500">nghìn đồng</span>
        </label>
        <button onClick={add} disabled={!valid} className="h-11 shrink-0 rounded-xl bg-red-600 px-4 font-semibold text-white disabled:opacity-40">
          Thêm
        </button>
      </div>
      {input && !valid && (
        <p className="mt-1 text-xs text-red-600">
          {s.denoms.length >= MAX_DENOMS ? `Tối đa ${MAX_DENOMS} mệnh giá.` : "Mệnh giá từ 1 nghìn đến 100 triệu đồng."}
        </p>
      )}
      <div className="mt-2 flex min-h-[48px] items-center justify-between gap-3">
        <span className="text-[15px]">Số bao có hạn (bốc hết là thôi)</span>
        <button
          role="switch"
          aria-label="Số bao có hạn"
          aria-checked={s.limited}
          onClick={() => setLimited(!s.limited)}
          className={`relative h-8 w-14 shrink-0 rounded-full transition ${s.limited ? "bg-emerald-500" : "bg-slate-300"}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${s.limited ? "left-7" : "left-1"}`} />
        </button>
      </div>
      {s.limited && total > 0 && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Tổng {total} bao · cần chuẩn bị <b>{formatVnd(budget(s.denoms))}</b>
        </p>
      )}
    </section>
  );
}

function MoneyReveal({
  result,
  sound,
  onChangeWish,
  onClose,
}: {
  result: Result;
  sound: boolean;
  onChangeWish: () => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [cloud, setCloud] = useState(false);
  useEffect(() => {
    let alive = true;
    setCanSpeak(speechSupported());
    cloudTtsEnabled().then((ok) => {
      if (!alive || !ok) return;
      setCloud(true);
      setCanSpeak(true);
    });
    return () => {
      alive = false;
      stopSpeaking();
    };
  }, []);

  function tear() {
    if (open) return;
    if (sound) {
      rip();
      window.setTimeout(() => chime(), 250);
    }
    vibrate([40, 30, 80]);
    setOpen(true);
  }

  function read() {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    setReading(true);
    const voice = chosenCloudVoice(speechPrefs.voice(), cloud);
    speak({
      parts: lixiSpeech(result.amount, result.wish, result.name),
      audioUrl: voice ? lixiAudioUrl(result.amount, wishIndex(result.wish), result.name, voice) : null,
      rate: speechPrefs.rate(),
      voiceName: speechPrefs.voice(),
      onEnd: () => setReading(false),
    });
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal aria-label="Bao lì xì">
      <div className="w-full max-w-sm">
        {!open ? (
          <button onClick={tear} className="mx-auto flex w-full flex-col items-center gap-3 text-white" aria-label="Mở bao lì xì">
            <div className="relative h-72 w-52 anim-zoom-in rounded-2xl border-4 border-yellow-400 bg-gradient-to-b from-red-600 to-red-800 shadow-2xl">
              <div className="absolute inset-x-0 top-0 h-20 rounded-b-[50%] border-b-4 border-yellow-400 bg-red-700" />
              <div className="absolute left-1/2 top-14 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-4 border-yellow-300 bg-yellow-400 text-2xl font-black text-red-700">
                福
              </div>
              <div className="absolute inset-x-0 bottom-8 text-center text-xl font-black text-yellow-300">Lộc Xuân</div>
            </div>
            <span className="text-lg font-semibold">{result.name ? `${result.name}, chạm để mở bao!` : "Chạm để mở bao!"}</span>
          </button>
        ) : (
          <div className="overflow-hidden rounded-3xl bg-gradient-to-b from-red-600 to-red-800 p-1 shadow-2xl">
            <div className="rounded-[22px] bg-amber-50 px-5 pb-5 pt-6 text-center">
              {result.name && (
                <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-600">
                  {result.color && <ColorDot color={result.color} />}
                  {result.name} nhận được
                </div>
              )}
              <div className="my-2 text-5xl font-black tabular-nums text-red-700 drop-shadow-sm">{formatVnd(result.amount)}</div>
              <div className="mx-auto mb-3 h-px w-2/3 bg-amber-300" />
              <p className="text-[17px] italic leading-relaxed text-stone-800">“{result.wish}”</p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button onClick={onChangeWish} className="h-11 rounded-xl bg-white text-sm font-semibold shadow-sm active:bg-slate-100">
                  🔁 Lời chúc khác
                </button>
                {canSpeak ? (
                  <button onClick={read} className="h-11 rounded-xl bg-white text-sm font-semibold shadow-sm active:bg-slate-100">
                    {reading ? "⏹ Dừng đọc" : "🔊 Đọc lời chúc"}
                  </button>
                ) : (
                  <span />
                )}
              </div>
              <button onClick={onClose} className="mt-2 h-12 w-full rounded-xl bg-red-600 text-base font-bold text-white active:bg-red-700">
                Nhận lộc 🙏
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
