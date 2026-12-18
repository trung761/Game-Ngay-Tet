"use client";

import { useEffect, useRef, useState } from "react";
import type { AppState, FortuneDraw, FortuneState, Player } from "@/lib/types";
import { FORTUNE_RANKS, type Fortune, type FortuneRank } from "@/lib/fortune-types";
import { findFortune, fortunePool, pickFortune, rerollFortune, shareText, stickNumber, TROI_CHO } from "@/lib/fortune";
import { canvasToBlob, renderCollage, renderStory } from "@/lib/fortune-image";
import { newId } from "@/lib/id";
import { knock, unlockAudio, vibrate } from "@/lib/sound";
import { Modal } from "./Modal";
import {
  SPEEDS,
  chosenCloudVoice,
  cloudTtsEnabled,
  onVoicesChanged,
  setPlayingRate,
  speak as speakAloud,
  speechParts,
  speechPrefs,
  speechSupported,
  stopSpeaking,
  vietnameseVoices,
} from "@/lib/speech";
import { CLOUD_PREFIX, CLOUD_VOICES, cloudVoiceLabel, fortuneAudioUrl, isBuiltinFortuneId } from "@/lib/tts-voices";

const ME: Player = { id: "me", name: "Bạn", color: "#dc2626" };

export type Stage = "idle" | "shaking" | "stick" | "paper";

export function FortuneScreen({ state, update }: { state: AppState; update: (fn: (s: AppState) => AppState) => void }) {
  const { fortune } = state;
  const people = state.players.length ? state.players : [ME];
  const [selectedId, setSelectedId] = useState(people[0].id);
  const [stage, setStage] = useState<Stage>("idle");
  const [stickNo, setStickNo] = useState("");
  const [pendingReroll, setPendingReroll] = useState(false);
  const [image, setImage] = useState<{ url: string; blob: Blob; name: string } | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const selected = people.find((p) => p.id === selectedId) ?? people[0];
  const draw = fortune.draws.find((d) => d.playerId === selected.id);
  const current = draw ? findFortune(draw.fortuneId, fortune.customs) : undefined;
  const pool = fortunePool(fortune.customs, fortune.useCustoms);

  const setFortune = (fn: (f: FortuneState) => FortuneState) => update((s) => ({ ...s, fortune: fn(s.fortune) }));

  // Đổi người thì hiện quẻ của họ (nếu có), không thì về ống xăm.
  useEffect(() => {
    setStage(draw ? "paper" : "idle");
    setPendingReroll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.id]);

  function startShake(reroll = false) {
    if (stageRef.current === "shaking" || stageRef.current === "stick") return;
    unlockAudio();
    setPendingReroll(reroll);
    setStage("shaking");
    vibrate([60, 40, 60, 40, 60, 40, 60]);
    window.setTimeout(() => finishShake(reroll), 1700);
  }

  function finishShake(reroll: boolean) {
    const others = fortune.draws.filter((d) => d.playerId !== selected.id).map((d) => d.fortuneId);
    const f = reroll && draw ? rerollFortune(pool, draw.fortuneId) : pickFortune(pool, Math.random, others);
    const entry: FortuneDraw = {
      id: draw?.id ?? newId(),
      at: Date.now(),
      playerId: selected.id,
      playerName: selected.name,
      color: selected.color,
      fortuneId: f.id,
      rerolled: reroll || (draw?.rerolled ?? false),
    };
    setFortune((fs) => ({ ...fs, draws: [...fs.draws.filter((d) => d.playerId !== selected.id), entry] }));
    setStickNo(stickNumber(f, fortune.customs));
    knock();
    vibrate(80);
    setStage("stick");
    window.setTimeout(() => setStage("paper"), 1300);
  }

  const startShakeRef = useRef(startShake);
  startShakeRef.current = startShake;
  const { motionOn, motionMsg, enableMotion } = useShakeSensor(() => {
    if (stageRef.current === "idle") startShakeRef.current(false);
  });

  async function makeStory() {
    if (!current) return;
    const canvas = renderStory(current, selected.name);
    const blob = await canvasToBlob(canvas);
    setImage({ url: URL.createObjectURL(blob), blob, name: `que-${slug(selected.name)}.png` });
  }

  async function makeCollage() {
    const items = fortune.draws
      .map((d) => ({ name: d.playerName, color: d.color, fortune: findFortune(d.fortuneId, fortune.customs) }))
      .filter((x): x is { name: string; color: string; fortune: Fortune } => !!x.fortune);
    if (!items.length) return;
    const blob = await canvasToBlob(renderCollage(items));
    setImage({ url: URL.createObjectURL(blob), blob, name: "que-ca-nhom.png" });
  }

  const drawnCount = fortune.draws.length;

  return (
    <div className="flex flex-col gap-4">
      {/* Chọn người */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-2 font-semibold">Ai xin quẻ?</h2>
        <div className="flex flex-wrap gap-1.5">
          {people.map((p) => {
            const d = fortune.draws.find((x) => x.playerId === p.id);
            const on = p.id === selected.id;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                disabled={stage === "shaking" || stage === "stick"}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-3.5 text-[15px] font-semibold ${on ? "text-white" : "bg-white"}`}
                style={{ borderColor: p.color, backgroundColor: on ? p.color : undefined, color: on ? undefined : p.color }}
              >
                {p.name}
                {d && <span>{d.fortuneId === TROI_CHO.id ? "😅" : "✓"}</span>}
              </button>
            );
          })}
        </div>
      </section>

      {/* Ống xăm hoặc tờ quẻ */}
      {stage !== "paper" || !current ? (
        <section className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-red-700 to-red-900 px-4 pb-5 pt-8 text-white shadow-md">
          <Tube stage={stage} stickNo={stickNo} />
          <p className="mb-3 mt-4 text-center text-sm opacity-90">
            {stage === "shaking"
              ? "Lạc lạc lạc… thành tâm khấn vái…"
              : stage === "stick"
                ? `Xăm số ${stickNo} văng ra!`
                : `${selected.name} thành tâm khấn rồi lắc ống xăm.`}
          </p>
          {stage === "idle" && (
            <>
              <button
                onClick={() => startShake(false)}
                className="h-16 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-xl font-black text-red-800 shadow-md active:scale-[0.98]"
              >
                🎋 LẮC ỐNG XĂM
              </button>
              {!motionOn && (
                <button onClick={enableMotion} className="mt-2 h-11 w-full rounded-xl bg-white/15 text-sm font-semibold active:bg-white/25">
                  📳 Bật lắc điện thoại thật
                </button>
              )}
              {motionMsg && <p className="mt-2 text-center text-xs opacity-90">{motionMsg}</p>}
            </>
          )}
        </section>
      ) : (
        <>
          <FortunePaper fortune={current} name={selected.name} key={`${draw?.fortuneId}-${draw?.at}`} />
          <FortuneActions
            fortune={current}
            name={selected.name}
            canReroll={!!draw && !draw.rerolled}
            onReroll={() => startShake(true)}
            onStory={makeStory}
            onNext={() => {
              const next = people.find((p) => !fortune.draws.some((d) => d.playerId === p.id));
              if (next) setSelectedId(next.id);
            }}
            hasNext={people.some((p) => !fortune.draws.some((d) => d.playerId === p.id))}
          />
          {pendingReroll && current.id === TROI_CHO.id && (
            <p className="-mt-2 text-center text-sm font-semibold text-red-700">😅 Đã bảo rồi mà… xin lại thì phải chịu thôi!</p>
          )}
        </>
      )}

      {/* Cả nhóm */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">Quẻ của cả nhóm</h2>
          <span className="text-xs text-slate-500">
            {drawnCount}/{people.length} người
          </span>
        </div>
        {drawnCount === 0 ? (
          <p className="text-sm text-slate-500">Chưa ai xin quẻ.</p>
        ) : (
          <ul className="mb-2 flex flex-col gap-1">
            {fortune.draws.map((d) => {
              const f = findFortune(d.fortuneId, fortune.customs);
              return (
                <li key={d.id}>
                  <button
                    onClick={() => setSelectedId(d.playerId)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-left text-sm active:bg-slate-100"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="truncate">{d.playerName}</span>
                    </span>
                    <span className="truncate text-red-700">
                      {f ? `${f.rank} · ${f.title}` : "(quẻ đã bị xoá)"}
                      {d.rerolled && " 🔁"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={makeCollage}
            disabled={drawnCount === 0}
            className="h-12 rounded-xl bg-red-600 text-sm font-semibold text-white active:bg-red-700 disabled:opacity-40"
          >
            🖼️ Ảnh ghép cả nhóm
          </button>
          <button
            onClick={() => setResetOpen(true)}
            disabled={drawnCount === 0}
            className="h-12 rounded-xl bg-slate-100 text-sm font-semibold active:bg-slate-200 disabled:opacity-40"
          >
            ↺ Xin quẻ lượt mới
          </button>
        </div>
      </section>

      {/* Quẻ nội bộ */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="font-semibold">Quẻ nội bộ ({fortune.customs.length})</h2>
          <button onClick={() => setCustomOpen(true)} className="h-10 rounded-xl bg-amber-100 px-3 text-sm font-semibold text-amber-900 active:bg-amber-200">
            ✍️ Quản lý
          </button>
        </div>
        <p className="text-sm text-slate-500">
          Nhóm tự viết quẻ “về nhau” để trộn vào ống xăm. Bộ có sẵn gồm {pool.length - (fortune.useCustoms ? fortune.customs.length : 0)} quẻ.
        </p>
        <label className="mt-2 flex min-h-[44px] items-center gap-2 text-[15px]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-red-600"
            checked={fortune.useCustoms}
            onChange={(e) => setFortune((f) => ({ ...f, useCustoms: e.target.checked }))}
          />
          Trộn quẻ nội bộ vào ống xăm
        </label>
      </section>

      {image && <ImageModal image={image} onClose={() => { URL.revokeObjectURL(image.url); setImage(null); }} />}

      <Modal
        open={resetOpen}
        title="Xin quẻ lượt mới?"
        onClose={() => setResetOpen(false)}
        actions={[
          {
            label: "Xoá quẻ đã xin",
            variant: "danger",
            onClick: () => {
              setFortune((f) => ({ ...f, draws: [] }));
              setStage("idle");
              setResetOpen(false);
            },
          },
          { label: "Huỷ", onClick: () => setResetOpen(false) },
        ]}
      >
        <p className="text-slate-700">Quẻ của mọi người sẽ bị xoá để xin lại từ đầu. Quẻ nội bộ vẫn giữ nguyên.</p>
      </Modal>

      <Modal open={customOpen} title="Quẻ nội bộ" onClose={() => setCustomOpen(false)} full>
        <CustomFortunes
          customs={fortune.customs}
          onChange={(customs) => setFortune((f) => ({ ...f, customs }))}
        />
      </Modal>
    </div>
  );
}

export function slug(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
}

// ---------------- Ống xăm ----------------

export function Tube({ stage, stickNo }: { stage: Stage; stickNo: string }) {
  return (
    <div className="relative h-[230px] w-[150px]">
      {/* que xăm văng ra */}
      {stage === "stick" && (
        <div className="anim-stick-out absolute left-[62px] top-[10px] z-10 flex h-[170px] w-[22px] flex-col items-center justify-start rounded-md border-2 border-amber-800 bg-gradient-to-b from-amber-200 to-amber-400 pt-2 text-[11px] font-black text-red-800">
          <span className="[writing-mode:vertical-rl]">Xăm {stickNo}</span>
        </div>
      )}
      <div className={`absolute inset-x-0 bottom-0 h-[230px] origin-bottom ${stage === "shaking" ? "anim-shake-tube" : ""}`}>
        {/* các que trong ống */}
        {[18, 34, 50, 66, 82, 98, 114].map((x, i) => (
          <div
            key={x}
            className="absolute w-[12px] rounded-t-sm border border-amber-800/60 bg-amber-300"
            style={{ left: x, top: 8 + (i % 3) * 10, height: 120, transform: `rotate(${(i - 3) * 3}deg)` }}
          />
        ))}
        {/* thân ống */}
        <div className="absolute inset-x-0 bottom-0 h-[150px] rounded-b-[28px] rounded-t-lg border-4 border-yellow-400 bg-gradient-to-r from-red-800 via-red-600 to-red-800 shadow-2xl">
          <div className="absolute inset-x-0 top-3 h-2 bg-yellow-400/80" />
          <div className="absolute inset-x-0 bottom-5 h-2 bg-yellow-400/80" />
          <div className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-yellow-300 bg-yellow-400 text-xl font-black text-red-700">
            Lộc
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- Tờ quẻ ----------------

export const starStr = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

export function FortunePaper({ fortune: f, name }: { fortune: Fortune; name: string }) {
  const special = f.id === TROI_CHO.id;
  return (
    <section className="anim-unroll relative overflow-hidden rounded-2xl border-[6px] border-red-700 bg-[#fef3c7] shadow-xl">
      <div className="h-4 bg-gradient-to-b from-amber-800 to-amber-600" />
      <div className="border-4 border-double border-amber-700/60 m-2 rounded-xl px-4 pb-5 pt-4 text-center">
        <div className="text-xs font-semibold uppercase tracking-widest text-amber-800">Quẻ của {name}</div>
        <div className={`mt-1 font-serif text-3xl font-black ${special ? "text-slate-700" : "text-red-700"}`}>{f.rank}</div>
        <h3 className="mt-1 font-serif text-xl font-bold text-amber-900">{f.title}</h3>
        {f.story && <p className="mt-1 text-[13px] italic text-amber-800/90">📖 {f.story}</p>}
        <div className="my-3 font-serif text-[17px] italic leading-relaxed text-stone-900 [text-wrap:balance]">
          <p>{f.verse[0]}</p>
          <p>{f.verse[1]}</p>
        </div>
        <div className="mx-auto mb-3 h-px w-2/3 bg-amber-600/60" />
        <p className="text-left text-[15px] leading-relaxed text-stone-700">
          <b className="text-amber-900">Lời giải: </b>
          {f.meaning}
        </p>
        <dl className="mt-3 space-y-1.5 text-left text-[15px]">
          {(
            [
              ["💰 Tiền", f.money],
              ["💕 Tình", f.love],
              ["💼 Việc", f.work],
            ] as const
          ).map(([label, v]) => (
            <div key={label}>
              <dt className="flex items-center justify-between font-semibold text-amber-900">
                {label} <span className="text-amber-500">{starStr(v.stars)}</span>
              </dt>
              <dd className="text-stone-700">{v.text}</dd>
            </div>
          ))}
          {f.extra?.map((e) => (
            <div key={e.label}>
              <dt className="font-semibold text-amber-900">• {e.label}</dt>
              <dd className="text-stone-700">{e.text}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 grid grid-cols-3 gap-1.5 text-xs">
          <div className="rounded-lg bg-red-700 p-2 text-white">
            <div className="opacity-80">Số may mắn</div>
            <div className="text-lg font-black">{f.luckyNumber}</div>
          </div>
          <div className="rounded-lg bg-red-700 p-2 text-white">
            <div className="opacity-80">Màu</div>
            <div className="font-bold">{f.luckyColor}</div>
          </div>
          <div className="rounded-lg bg-red-700 p-2 text-white">
            <div className="opacity-80">Món ăn</div>
            <div className="font-bold">{f.luckyFood}</div>
          </div>
        </div>
        <p className="mt-3 rounded-lg bg-amber-100 p-2 text-sm font-semibold text-red-800">🚫 {f.taboo}</p>
        {f.wish && (
          <p className="mt-3 rounded-xl border-2 border-yellow-400 bg-red-700 px-3 py-2.5 font-serif text-[15px] font-semibold leading-relaxed text-yellow-100">
            🧧 {f.wish}
          </p>
        )}
      </div>
      <div className="h-4 bg-gradient-to-t from-amber-800 to-amber-600" />
    </section>
  );
}

export function FortuneActions({
  fortune,
  name,
  canReroll,
  onReroll,
  onStory,
  onNext,
  hasNext,
}: {
  fortune: Fortune;
  name: string;
  canReroll: boolean;
  onReroll: () => void;
  onStory: () => void;
  onNext: () => void;
  hasNext: boolean;
}) {
  const [speaking, setSpeaking] = useState(false);
  const [confirmReroll, setConfirmReroll] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ttsOk, setTtsOk] = useState(false);
  const [rate, setRate] = useState(1.25);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const [cloud, setCloud] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setRate(speechPrefs.rate());
    setVoiceName(speechPrefs.voice());
    cloudTtsEnabled().then((ok) => {
      if (!alive || !ok) return;
      setCloud(true);
      setTtsOk(true);
    });
    if (!speechSupported()) {
      return () => {
        alive = false;
        stopSpeaking();
      };
    }
    setTtsOk(true);
    const refresh = () => setVoices(vietnameseVoices());
    refresh();
    const off = onVoicesChanged(refresh);
    return () => {
      alive = false;
      off();
      stopSpeaking();
    };
  }, []);

  // Đổi quẻ khác thì dừng đọc quẻ cũ.
  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
  }, [fortune.id]);

  const cloudVoice = chosenCloudVoice(voiceName, cloud);
  const ttsDevice = typeof window !== "undefined" && speechSupported();

  function speak(r = rate, v = voiceName) {
    if (!ttsOk) return;
    const cv = chosenCloudVoice(v, cloud);
    const audioUrl = cv ? fortuneAudioUrl(fortune.id, name, cv) : null;
    setSpeaking(true);
    setLoading(Boolean(audioUrl));
    speakAloud({
      parts: speechParts(fortune, name),
      audioUrl,
      rate: r,
      voiceName: v,
      onPlaying: () => setLoading(false),
      onEnd: () => {
        setSpeaking(false);
        setLoading(false);
      },
    });
  }

  function toggle() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else speak();
  }
  // Đổi quẻ / dừng thì tắt chữ "đang tải".
  useEffect(() => {
    if (!speaking) setLoading(false);
  }, [speaking]);

  function changeRate(r: number) {
    setRate(r);
    speechPrefs.setRate(r);
    if (speaking && !setPlayingRate(r)) speak(r);
  }

  function changeVoice(v: string) {
    setVoiceName(v);
    speechPrefs.setVoice(v);
    if (speaking) speak(rate, v);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText(fortune, name));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* bỏ qua */
    }
  }

  const b = "h-12 rounded-xl text-sm font-semibold active:scale-[0.98]";
  return (
    <section className="grid grid-cols-2 gap-2">
      {ttsOk && (
        <div className="col-span-2 flex flex-col gap-2">
          <button onClick={toggle} className={`${b} h-14 bg-red-600 text-base text-white`}>
            {speaking ? (loading ? "⏳ Đang tải giọng… (bấm để dừng)" : "⏹ Dừng đọc") : "🔊 Đọc to quẻ cho cả nhóm"}
          </button>
          <div className="flex items-center gap-2 text-sm">
            <span className="shrink-0 text-slate-500">Tốc độ</span>
            <div className="flex flex-1 gap-1">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  onClick={() => changeRate(s)}
                  className={`h-9 flex-1 rounded-lg font-semibold ${rate === s ? "bg-red-600 text-white" : "bg-white text-slate-700 shadow-sm"}`}
                >
                  {s === 1 ? "1×" : `${s}×`}
                </button>
              ))}
            </div>
          </div>
          {(cloud || voices.length > 1) && (
            <label className="flex items-center gap-2 text-sm">
              <span className="shrink-0 text-slate-500">Giọng</span>
              <select
                value={
                  cloudVoice
                    ? CLOUD_PREFIX + cloudVoice
                    : voices.some((v) => v.name === voiceName)
                      ? (voiceName ?? "")
                      : (voices[0]?.name ?? "device:")
                }
                onChange={(e) => changeVoice(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg bg-white px-2 shadow-sm"
              >
                {cloud && (
                  <optgroup label="Giọng Viettel AI">
                    {CLOUD_VOICES.map((v) => (
                      <option key={v.id} value={CLOUD_PREFIX + v.id}>
                        {cloudVoiceLabel(v)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {ttsDevice && (
                  <optgroup label="Giọng có sẵn của máy">
                    {voices.length === 0 && <option value="device:">Giọng mặc định của máy</option>}
                    {voices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name.replace(/^Microsoft\s+|\s*\(.*\)$/g, "").replace(/ Online$/, "")}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
          )}
          {cloudVoice && !isBuiltinFortuneId(fortune.id) && (
            <p className="text-xs text-slate-500">Quẻ nội bộ đọc bằng giọng của máy (giọng Viettel chỉ đọc quẻ có sẵn).</p>
          )}
        </div>
      )}
      <button onClick={onStory} className={`${b} bg-white shadow-sm`}>
        📸 Ảnh story
      </button>
      <button onClick={copy} className={`${b} bg-white shadow-sm`}>
        {copied ? "✓ Đã chép" : "📋 Chép chữ"}
      </button>
      {canReroll && (
        <button onClick={() => setConfirmReroll(true)} className={`${b} bg-amber-100 text-amber-900`}>
          🙏 Không phục, xin lại
        </button>
      )}
      {hasNext && (
        <button onClick={onNext} className={`${b} ${canReroll ? "" : "col-span-2"} bg-slate-800 text-white`}>
          Người tiếp theo →
        </button>
      )}
      <Modal
        open={confirmReroll}
        title="Xin lại quẻ?"
        onClose={() => setConfirmReroll(false)}
        actions={[
          {
            label: "Vẫn xin lại",
            variant: "primary",
            onClick: () => {
              setConfirmReroll(false);
              onReroll();
            },
          },
          { label: "Thôi, giữ quẻ này", onClick: () => setConfirmReroll(false) },
        ]}
      >
        <p className="text-slate-700">
          Mỗi người chỉ được xin lại <b>1 lần</b>. Trời đã cho mà còn chê thì… có khi ra quẻ “Trời đã cho mà còn chê” đấy.
        </p>
      </Modal>
    </section>
  );
}

// ---------------- Ảnh ----------------

export function ImageModal({ image, onClose }: { image: { url: string; blob: Blob; name: string }; onClose: () => void }) {
  const file = typeof File !== "undefined" ? new File([image.blob], image.name, { type: "image/png" }) : null;
  const canShareFile =
    !!file && typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  function download() {
    const a = document.createElement("a");
    a.href = image.url;
    a.download = image.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <Modal
      open
      full
      title="Ảnh quẻ"
      onClose={onClose}
      actions={[
        ...(canShareFile && file
          ? [{ label: "📤 Chia sẻ / lưu ảnh", variant: "primary" as const, onClick: () => navigator.share({ files: [file] }).catch(() => undefined) }]
          : []),
        { label: "⬇️ Tải ảnh về", variant: canShareFile ? undefined : ("primary" as const), onClick: download },
        { label: "Đóng", onClick: onClose },
      ]}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.url} alt="Ảnh quẻ" className="mx-auto max-h-[60dvh] w-auto rounded-xl shadow" />
      <p className="mt-2 text-center text-xs text-slate-500">Trên iPhone có thể nhấn giữ vào ảnh để lưu.</p>
    </Modal>
  );
}

// ---------------- Quẻ nội bộ ----------------

type Draft = {
  id: string | null;
  title: string;
  rank: FortuneRank;
  verse0: string;
  verse1: string;
  meaning: string;
  money: string;
  love: string;
  work: string;
  luckyNumber: string;
  luckyColor: string;
  luckyFood: string;
  taboo: string;
};

const emptyDraft = (): Draft => ({
  id: null,
  title: "",
  rank: "Trung cát",
  verse0: "",
  verse1: "",
  meaning: "",
  money: "",
  love: "",
  work: "",
  luckyNumber: "",
  luckyColor: "",
  luckyFood: "",
  taboo: "",
});

const RANK_STARS: Record<FortuneRank, number> = {
  "Thượng thượng cát": 5,
  "Đại cát": 5,
  "Thượng cát": 4,
  "Trung cát": 4,
  "Tiểu cát": 3,
};

const fieldCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200";

function CustomFortunes({ customs, onChange }: { customs: Fortune[]; onChange: (c: Fortune[]) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);

  if (draft) {
    const set = (k: keyof Draft, v: string) => setDraft({ ...draft, [k]: v });
    const errors: string[] = [];
    if (!draft.title.trim()) errors.push("Chưa có tên quẻ");
    if (!draft.verse0.trim() || !draft.verse1.trim()) errors.push("Cần đủ hai câu thơ");
    if (!draft.meaning.trim()) errors.push("Chưa có lời giải");
    const save = () => {
      if (errors.length) return;
      const stars = RANK_STARS[draft.rank];
      const f: Fortune = {
        id: draft.id ?? `c-${newId()}`,
        rank: draft.rank,
        title: draft.title.trim(),
        verse: [draft.verse0.trim(), draft.verse1.trim()],
        meaning: draft.meaning.trim(),
        money: { text: draft.money.trim() || "Tiền vào như nước.", stars },
        love: { text: draft.love.trim() || "Tình duyên phơi phới.", stars },
        work: { text: draft.work.trim() || "Công việc hanh thông.", stars },
        luckyNumber: Number.parseInt(draft.luckyNumber, 10) || 8,
        luckyColor: draft.luckyColor.trim() || "đỏ",
        luckyFood: draft.luckyFood.trim() || "bánh chưng",
        taboo: draft.taboo.trim() || "Kiêng buồn.",
      };
      onChange(draft.id ? customs.map((c) => (c.id === draft.id ? f : c)) : [...customs, f]);
      setDraft(null);
    };
    const input = (k: keyof Draft, label: string, ph = "", extra: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}) => (
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">{label}</span>
        <input className={fieldCls} value={draft[k] as string} placeholder={ph} onChange={(e) => set(k, e.target.value)} {...extra} />
      </label>
    );
    return (
      <div className="flex flex-col gap-3 pb-4">
        {input("title", "Tên quẻ *", "Ví dụ: Ông hoàng ngủ nướng", { maxLength: 60 })}
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Hạng quẻ</span>
          <select className={fieldCls} value={draft.rank} onChange={(e) => set("rank", e.target.value)}>
            {FORTUNE_RANKS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        {input("verse0", "Câu thơ 1 (6 chữ) *", "Đầu năm dậy sớm lạ chưa,", { maxLength: 80 })}
        {input("verse1", "Câu thơ 2 (8 chữ) *", "Hoá ra mơ ngủ, giao thừa còn xa.", { maxLength: 100 })}
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Lời giải *</span>
          <textarea className={fieldCls} rows={3} value={draft.meaning} maxLength={300} onChange={(e) => set("meaning", e.target.value)} />
        </label>
        <p className="text-xs text-slate-500">Các ô dưới không bắt buộc, để trống thì app tự điền câu chúc chung.</p>
        {input("money", "Vận tiền", "", { maxLength: 100 })}
        {input("love", "Vận tình", "", { maxLength: 100 })}
        {input("work", "Vận công việc", "", { maxLength: 100 })}
        <div className="grid grid-cols-2 gap-2">
          {input("luckyNumber", "Số may mắn", "8", { inputMode: "numeric", maxLength: 2 })}
          {input("luckyColor", "Màu may mắn", "đỏ", { maxLength: 30 })}
        </div>
        {input("luckyFood", "Món ăn may mắn", "bánh chưng", { maxLength: 40 })}
        {input("taboo", "Điều kiêng", "Kiêng…", { maxLength: 100 })}
        {errors.length > 0 && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.join(" · ")}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setDraft(null)} className="h-12 rounded-xl bg-slate-100 font-semibold">
            Huỷ
          </button>
          <button onClick={save} disabled={errors.length > 0} className="h-12 rounded-xl bg-red-600 font-semibold text-white disabled:opacity-40">
            Lưu quẻ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={() => setDraft(emptyDraft())}
        className="h-12 rounded-xl border-2 border-dashed border-red-300 font-semibold text-red-700 active:bg-red-50"
      >
        + Viết quẻ nội bộ mới
      </button>
      {customs.length === 0 && <p className="text-sm text-slate-500">Chưa có quẻ nội bộ nào.</p>}
      {customs.map((c) => (
        <div key={c.id} className="rounded-xl bg-amber-50 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-red-700">{c.rank}</div>
              <div className="font-bold">{c.title}</div>
              <div className="text-sm italic text-stone-600">
                {c.verse[0]} {c.verse[1]}
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <button
                onClick={() =>
                  setDraft({
                    id: c.id,
                    title: c.title,
                    rank: c.rank,
                    verse0: c.verse[0],
                    verse1: c.verse[1],
                    meaning: c.meaning,
                    money: c.money.text,
                    love: c.love.text,
                    work: c.work.text,
                    luckyNumber: String(c.luckyNumber),
                    luckyColor: c.luckyColor,
                    luckyFood: c.luckyFood,
                    taboo: c.taboo,
                  })
                }
                className="h-9 rounded-lg px-3 text-sm font-semibold text-blue-600 active:bg-blue-50"
              >
                Sửa
              </button>
              <button
                onClick={() => onChange(customs.filter((x) => x.id !== c.id))}
                className="h-9 rounded-lg px-3 text-sm font-semibold text-red-600 active:bg-red-50"
              >
                Xoá
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------- Lắc điện thoại thật ----------------

/** Bật cảm biến lắc (iPhone cần xin quyền trong lúc bấm nút). Gọi onShake khi lắc đủ mạnh. */
export function useShakeSensor(onShake: () => void) {
  const [motionOn, setMotionOn] = useState(false);
  const [motionMsg, setMotionMsg] = useState<string | null>(null);
  const cb = useRef(onShake);
  useEffect(() => {
    cb.current = onShake;
  });

  useEffect(() => {
    if (!motionOn) return;
    let last: { x: number; y: number; z: number } | null = null;
    let energy = 0;
    let lastT = Date.now();
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const now = Date.now();
      energy = Math.max(0, energy - (now - lastT) * 0.02);
      lastT = now;
      if (last) {
        const delta = Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
        if (delta > 12) energy += delta;
      }
      last = { x: a.x, y: a.y, z: a.z };
      if (energy > 60) {
        energy = 0;
        cb.current();
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [motionOn]);

  async function enableMotion() {
    const DM = (typeof window !== "undefined" ? window.DeviceMotionEvent : undefined) as
      | (typeof DeviceMotionEvent & { requestPermission?: () => Promise<"granted" | "denied"> })
      | undefined;
    if (!DM) {
      setMotionMsg("Máy này không có cảm biến lắc. Bấm nút để lắc nhé.");
      return;
    }
    try {
      if (typeof DM.requestPermission === "function") {
        const r = await DM.requestPermission();
        if (r !== "granted") {
          setMotionMsg("Chưa được cho phép dùng cảm biến. Bấm nút để lắc nhé.");
          return;
        }
      }
      setMotionOn(true);
      setMotionMsg("Đã bật! Cầm chắc điện thoại rồi lắc mạnh vài cái.");
    } catch {
      setMotionMsg("Không bật được cảm biến. Bấm nút để lắc nhé.");
    }
  }

  return { motionOn, motionMsg, enableMotion };
}
