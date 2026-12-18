/**
 * Giọng đọc Viettel AI (đọc qua máy chủ của app, token không bao giờ xuống máy người chơi).
 * File này dùng chung cho máy chủ và trình duyệt.
 */

export type CloudVoice = { id: string; name: string; region: "Nam" | "Huế" | "Bắc"; male?: boolean };

export const CLOUD_VOICES: CloudVoice[] = [
  { id: "hcm-diemmy", name: "Diễm My", region: "Nam" },
  { id: "hcm-phuongly", name: "Phương Ly", region: "Nam" },
  { id: "hcm-thuydung", name: "Thùy Dung", region: "Nam" },
  { id: "hcm-thuyduyen", name: "Thùy Duyên", region: "Nam" },
  { id: "hcm-minhquan", name: "Minh Quân", region: "Nam", male: true },
  { id: "hue-maingoc", name: "Mai Ngọc", region: "Huế" },
  { id: "hue-baoquoc", name: "Bảo Quốc", region: "Huế", male: true },
  { id: "hn-quynhanh", name: "Quỳnh Anh", region: "Bắc" },
  { id: "hn-phuongtrang", name: "Phương Trang", region: "Bắc" },
  { id: "hn-thanhtung", name: "Thanh Tùng", region: "Bắc", male: true },
  { id: "hn-namkhanh", name: "Nam Khánh", region: "Bắc", male: true },
];

export const DEFAULT_CLOUD_VOICE = "hcm-diemmy";
/** Tiền tố cho lựa chọn giọng Viettel trong ô chọn giọng (phân biệt với giọng của máy). */
export const CLOUD_PREFIX = "viettel:";

export const isCloudVoice = (id: string): boolean => CLOUD_VOICES.some((v) => v.id === id);

export function cloudVoiceLabel(v: CloudVoice): string {
  return `${v.name} · ${v.male ? "nam" : "nữ"} miền ${v.region === "Huế" ? "Trung (Huế)" : v.region}`;
}

/** Đổi khi cách ghép câu đọc thay đổi, để không phát lại bản cũ đã lưu ở CDN. */
const FORMAT = "1";
export const NAME_MAX = 20;

/** Chỉ quẻ có sẵn mới đọc bằng giọng Viettel (quẻ nội bộ là chữ tuỳ ý). */
export const isBuiltinFortuneId = (id: string): boolean => /^q\d{1,3}$/.test(id) || id === "troi-cho";

export function cleanName(name: string): string {
  return name
    .replace(/[\u0000-\u001f\u007f<>{}\[\]\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX);
}

export function fortuneAudioUrl(fortuneId: string, name: string, voice: string): string | null {
  if (!isBuiltinFortuneId(fortuneId) || !isCloudVoice(voice)) return null;
  const q = new URLSearchParams({ k: "f", id: fortuneId, n: cleanName(name), v: voice, r: FORMAT });
  return `/api/tts?${q}`;
}

export function lixiAudioUrl(amount: number, wishIndex: number, name: string | null, voice: string): string | null {
  if (!isCloudVoice(voice) || wishIndex < 0) return null;
  const q = new URLSearchParams({ k: "l", a: String(amount), w: String(wishIndex), n: cleanName(name ?? ""), v: voice, r: FORMAT });
  return `/api/tts?${q}`;
}
