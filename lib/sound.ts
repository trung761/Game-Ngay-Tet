/** Hiệu ứng âm thanh tự tổng hợp bằng Web Audio, không cần file âm thanh. */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Gọi trong sự kiện bấm của người dùng để iPhone cho phép phát âm thanh. */
export function unlockAudio(): void {
  const a = audio();
  if (!a) return;
  const buf = a.createBuffer(1, 1, 22050);
  const src = a.createBufferSource();
  src.buffer = buf;
  src.connect(a.destination);
  src.start(0);
}

/** Tiếng "tạch" ngắn của vòng quay. */
export function tick(volume = 0.25): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(1800, t);
  osc.frequency.exponentialRampToValueAtTime(600, t + 0.03);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + 0.05);
}

/** Chuỗi nốt vui tai. */
export function chime(notes: number[] = [784, 988, 1175, 1568], step = 0.09, volume = 0.18): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime;
  notes.forEach((f, i) => {
    const t = t0 + i * step;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  });
}

/** Tiếng xé giấy: nhiễu trắng lọc thông cao. */
export function rip(): void {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * 0.35);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) * (Math.random() < 0.3 ? 1 : 0.3);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 1500;
  const gain = a.createGain();
  gain.gain.value = 0.5;
  src.connect(filter).connect(gain).connect(a.destination);
  src.start();
}

/** Tiếng que xăm rơi: vài tiếng gõ gỗ. */
export function knock(): void {
  const a = audio();
  if (!a) return;
  [0, 0.12, 0.2].forEach((dt, i) => {
    const t = a.currentTime + dt;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420 - i * 60, t);
    gain.gain.setValueAtTime(0.4 / (i + 1), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}
