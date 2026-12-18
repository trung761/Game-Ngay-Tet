import "server-only";
import { createHash } from "node:crypto";
import { findFortune } from "./fortune";
import { ALL_WISHES, MAX_AMOUNT, MIN_AMOUNT, lixiSpeech } from "./lixi-money";
import { speechParts } from "./speech";
import { NAME_MAX, cleanName, isBuiltinFortuneId, isCloudVoice } from "./tts-voices";
import { SERVER_ONLINE_ENABLED, supabaseAdmin } from "./supabase/admin";

/**
 * Đọc to bằng Viettel AI. Token chỉ nằm trên máy chủ (biến môi trường VIETTEL_TTS_TOKEN).
 * Máy chủ không nhận chữ tuỳ ý: chỉ ghép câu từ quẻ có sẵn hoặc lời chúc có sẵn, cộng thêm tên (tối đa 20 ký tự),
 * nên token không bị dùng để đọc nội dung khác.
 */

const TOKEN = process.env.VIETTEL_TTS_TOKEN?.trim() || "";
const ENDPOINT = "https://viettelai.vn/tts/speech_synthesis";
const MAX_CHARS = 2500;
/** Mỗi máy (theo địa chỉ IP) / cả app. Bản đã đọc được CDN lưu lại nên phát lại không tính. */
const PER_IP = { max: 20, windowSeconds: 600 };
const DAILY = { max: Number(process.env.TTS_DAILY_LIMIT) || 200, windowSeconds: 86_400 };

export const TTS_ENABLED = Boolean(TOKEN && SERVER_ONLINE_ENABLED);

export class TtsError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Ghép câu cần đọc từ tham số trên URL. Sai bất cứ chỗ nào thì báo lỗi 400. */
export function ttsText(params: URLSearchParams): { text: string; voice: string } {
  const voice = params.get("v") ?? "";
  if (!isCloudVoice(voice)) throw new TtsError(400, "Giọng không hợp lệ");
  const rawName = params.get("n") ?? "";
  if (rawName.length > NAME_MAX * 2) throw new TtsError(400, "Tên quá dài");
  const name = cleanName(rawName);

  let parts: { text: string }[];
  if (params.get("k") === "f") {
    const id = params.get("id") ?? "";
    const f = isBuiltinFortuneId(id) ? findFortune(id, []) : undefined;
    if (!f) throw new TtsError(400, "Quẻ không có sẵn");
    parts = speechParts(f, name || "bạn");
  } else if (params.get("k") === "l") {
    const amount = Number(params.get("a"));
    const w = Number(params.get("w"));
    if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT || amount % 1000 !== 0) throw new TtsError(400, "Mệnh giá không hợp lệ");
    if (!Number.isInteger(w) || !ALL_WISHES[w]) throw new TtsError(400, "Lời chúc không hợp lệ");
    parts = lixiSpeech(amount, ALL_WISHES[w], name || null);
  } else throw new TtsError(400, "Thiếu nội dung");

  const text = parts
    .map((p) => p.text.trim())
    .filter(Boolean)
    .map((t) => (/[.!?…,:;]$/.test(t) ? t : `${t}.`))
    .join(" ");
  if (text.length > MAX_CHARS) throw new TtsError(400, "Nội dung quá dài");
  return { text, voice };
}

/** Đổi một chuỗi thành uuid cố định (bảng rate_limits lưu theo uuid). */
function keyUuid(s: string): string {
  const h = createHash("sha256").update(`tts:${s}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

async function hit(key: string, action: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc("hit_rate_limit", {
    p_user: keyUuid(key),
    p_action: action,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  return Boolean(data);
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

export async function checkLimits(ip: string): Promise<void> {
  if (!(await hit(ip, "tts", PER_IP.max, PER_IP.windowSeconds))) throw new TtsError(429, "Đọc nhiều quá, chờ vài phút nhé");
  if (!(await hit("global", "tts-day", DAILY.max, DAILY.windowSeconds))) throw new TtsError(429, "Hôm nay hết lượt đọc giọng Viettel");
}

/** Gọi Viettel AI, trả về file MP3. */
export async function synthesize(text: string, voice: string): Promise<ArrayBuffer> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", accept: "*/*" },
    body: JSON.stringify({ text, voice, speed: 1, tts_return_option: 3, token: TOKEN, without_filter: false }),
    signal: AbortSignal.timeout(25_000),
    cache: "no-store",
  });
  const type = res.headers.get("content-type") || "";
  if (!res.ok || type.includes("json") || type.includes("text")) {
    // Không ghi token hay nội dung vào log, chỉ ghi mã lỗi.
    let detail = "";
    try {
      const j = (await res.json()) as { code?: unknown; vi_message?: unknown };
      detail = `${String(j.code ?? "")} ${String(j.vi_message ?? "")}`.slice(0, 200);
    } catch {
      /* không phải JSON */
    }
    console.error("Viettel TTS lỗi", res.status, detail);
    throw new TtsError(502, "Viettel AI không đọc được lúc này");
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength < 500) throw new TtsError(502, "Viettel AI trả về âm thanh rỗng");
  return buf;
}
