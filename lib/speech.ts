// Đọc to bằng giọng có sẵn trên máy (Web Speech API).
// Đọc từng đoạn ngắn, có nghỉ giữa các đoạn và đổi cao độ / tốc độ theo đoạn,
// nên nghe có ngữ điệu hơn đọc một mạch (và tránh lỗi Chrome tự cắt câu dài).
// Có giọng Viettel AI (máy chủ cài token) thì phát file MP3 do máy chủ đọc; lỗi thì quay về giọng của máy.
import type { Fortune } from "./fortune-types";
import { CLOUD_PREFIX, DEFAULT_CLOUD_VOICE, isCloudVoice } from "./tts-voices";

export type SpeechPart = { text: string; rate?: number; pitch?: number; pauseAfter?: number };

export const SPEEDS = [1, 1.25, 1.5] as const;
const RATE_KEY = "tts:rate";
const VOICE_KEY = "tts:voice";

export function speechParts(f: Fortune, name: string): SpeechPart[] {
  const parts: SpeechPart[] = [
    { text: `Quẻ của ${name}.`, pitch: 1.1, pauseAfter: 250 },
    { text: `${f.rank}! ${f.title}!`, pitch: 1.2, rate: 0.9, pauseAfter: 450 },
    ...(f.story ? [{ text: f.story, rate: 0.95, pauseAfter: 400 }] : []),
    { text: f.verse[0], rate: 0.85, pitch: 1.05, pauseAfter: 250 },
    { text: f.verse[1], rate: 0.85, pitch: 1.05, pauseAfter: 500 },
    { text: `Lời giải: ${f.meaning}`, pauseAfter: 350 },
    { text: `Tiền bạc: ${f.money.text}`, pauseAfter: 200 },
    { text: `Tình duyên: ${f.love.text}`, pauseAfter: 200 },
    { text: `Công việc: ${f.work.text}`, pauseAfter: 350 },
    ...(f.extra ?? []).map((e) => ({ text: `${e.label}: ${e.text}`, pauseAfter: 200 })),
    { text: `Số may mắn: ${f.luckyNumber}. Màu may mắn: ${f.luckyColor}. Món ăn may mắn: ${f.luckyFood}.`, pauseAfter: 350 },
    { text: f.taboo, pitch: 1.15, pauseAfter: 400 },
  ];
  if (f.wish) parts.push({ text: f.wish, pitch: 1.1, rate: 0.95 });
  return parts;
}

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Giọng tiếng Việt trên máy, giọng tự nhiên (Natural / Online / Google / Neural) xếp trước. */
export function vietnameseVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  const score = (v: SpeechSynthesisVoice) => (/natural|online|neural|google|premium|enhanced/i.test(v.name) ? 0 : 1);
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("vi"))
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

/** Danh sách giọng có thể về muộn (Chrome): gọi lại khi có. */
export function onVoicesChanged(cb: () => void): () => void {
  if (!speechSupported()) return () => {};
  const synth = window.speechSynthesis;
  synth.addEventListener?.("voiceschanged", cb);
  return () => synth.removeEventListener?.("voiceschanged", cb);
}

export const speechPrefs = {
  rate: (): number => {
    const v = Number(typeof localStorage === "undefined" ? NaN : localStorage.getItem(RATE_KEY));
    return (SPEEDS as readonly number[]).includes(v) ? v : 1.25;
  },
  setRate: (v: number) => localStorage.setItem(RATE_KEY, String(v)),
  voice: (): string | null => (typeof localStorage === "undefined" ? null : localStorage.getItem(VOICE_KEY)),
  setVoice: (name: string) => localStorage.setItem(VOICE_KEY, name),
};

let session = 0;
let audio: HTMLAudioElement | null = null;

export function stopSpeaking() {
  session++;
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio = null;
  }
  if (speechSupported()) window.speechSynthesis.cancel();
}

let cloudStatus: Promise<boolean> | null = null;

/** Máy chủ có giọng Viettel không (hỏi một lần mỗi lần mở trang). */
export function cloudTtsEnabled(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  cloudStatus ??= fetch("/api/tts", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { enabled: false }))
    .then((d: { enabled?: boolean }) => Boolean(d.enabled))
    .catch(() => false);
  return cloudStatus;
}

/**
 * Giọng Viettel đang chọn (id), hoặc null nếu dùng giọng của máy.
 * Chưa chọn gì mà máy chủ có giọng Viettel thì mặc định giọng miền Nam.
 */
export function chosenCloudVoice(pref: string | null, cloud: boolean): string | null {
  if (!cloud) return null;
  if (pref == null) return DEFAULT_CLOUD_VOICE;
  if (!pref.startsWith(CLOUD_PREFIX)) return null;
  const id = pref.slice(CLOUD_PREFIX.length);
  return isCloudVoice(id) ? id : DEFAULT_CLOUD_VOICE;
}

/** Đổi tốc độ khi đang phát giọng Viettel (không phải đọc lại từ đầu). Trả false nếu không phát MP3. */
export function setPlayingRate(rate: number): boolean {
  if (!audio) return false;
  audio.playbackRate = rate;
  return true;
}

/**
 * Đọc to: có `audioUrl` (giọng Viettel) thì phát file MP3 với tốc độ `rate`, giữ nguyên cao độ;
 * tải lỗi / hết lượt / chưa cài thì đọc `parts` bằng giọng của máy.
 */
export function speak(opts: {
  parts: SpeechPart[];
  audioUrl: string | null;
  rate: number;
  voiceName?: string | null;
  onEnd: () => void;
  onPlaying?: () => void;
}) {
  stopSpeaking();
  const my = session;
  let fellBack = false;
  const fallback = () => {
    if (my !== session || fellBack) return;
    fellBack = true;
    audio = null;
    if (speechSupported()) {
      opts.onPlaying?.();
      speakParts(opts.parts, { rate: opts.rate, voiceName: opts.voiceName, onEnd: opts.onEnd });
    } else opts.onEnd();
  };
  if (!opts.audioUrl || typeof Audio === "undefined") return fallback();
  const a = new Audio(opts.audioUrl);
  audio = a;
  a.preload = "auto";
  a.defaultPlaybackRate = opts.rate;
  a.playbackRate = opts.rate;
  (a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
  a.onplaying = () => {
    if (my === session) opts.onPlaying?.();
  };
  a.onended = () => {
    if (my !== session) return;
    audio = null;
    opts.onEnd();
  };
  a.onerror = fallback;
  a.play().catch((e: unknown) => {
    // Bị dừng chủ động thì thôi; lỗi khác (tải hỏng, trình duyệt chặn) thì đọc bằng giọng máy.
    if (e instanceof DOMException && e.name === "AbortError") return;
    fallback();
  });
}

/** Đọc lần lượt các đoạn. Gọi stopSpeaking() để dừng. */
export function speakParts(parts: SpeechPart[], opts: { rate: number; voiceName?: string | null; onEnd: () => void }) {
  if (!speechSupported()) return;
  stopSpeaking();
  const my = session;
  const synth = window.speechSynthesis;
  const voices = vietnameseVoices();
  const voice = voices.find((v) => v.name === opts.voiceName) ?? voices[0];
  let i = 0;
  const next = () => {
    if (my !== session) return;
    if (i >= parts.length) return opts.onEnd();
    const p = parts[i++];
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = voice?.lang ?? "vi-VN";
    if (voice) u.voice = voice;
    u.rate = Math.min(2, opts.rate * (p.rate ?? 1));
    u.pitch = p.pitch ?? 1;
    u.onend = () => window.setTimeout(next, (p.pauseAfter ?? 150) / opts.rate);
    u.onerror = (e) => {
      // "interrupted"/"canceled" là do mình dừng; lỗi khác thì bỏ qua đoạn này.
      if (my !== session) return;
      if (e.error === "interrupted" || e.error === "canceled") return opts.onEnd();
      next();
    };
    synth.speak(u);
  };
  next();
}
