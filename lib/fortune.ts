import type { Fortune } from "./fortune-types";
import { FORTUNES } from "./fortunes-data";

/** Xác suất xin lại thì ra quẻ "Trời đã cho mà còn chê". */
export const TROI_CHO_CHANCE = 0.3;

export const TROI_CHO: Fortune = {
  id: "troi-cho",
  rank: "Tiểu cát",
  title: "Trời đã cho mà còn chê",
  verse: ["Quẻ lành trời đã ban cho,", "Chê rồi xin lại, phải lo rửa nồi."],
  meaning:
    "Quẻ đẹp trời ban mà còn chê nên trời thu lại một nửa lộc. Vẫn là quẻ tốt, chỉ kèm thêm nhiệm vụ: rửa nồi bánh chưng giúp cả nhà.",
  money: { text: "Lộc vẫn về, nhưng chậm một nhịp vì bạn còn bận rửa nồi.", stars: 3 },
  love: { text: "Người ấy thích người biết đủ. Đừng chê nữa nha.", stars: 3 },
  work: { text: "Sếp rất quý tinh thần xin thêm, nên giao thêm việc.", stars: 3 },
  luckyNumber: 0,
  luckyColor: "đỏ mặt",
  luckyFood: "cơm nguội chan nước canh",
  taboo: "Kiêng xin lại lần nữa. Trời đang nhìn đấy.",
};

export function fortunePool(customs: Fortune[], useCustoms: boolean): Fortune[] {
  return useCustoms ? [...FORTUNES, ...customs] : FORTUNES;
}

export function findFortune(id: string, customs: Fortune[]): Fortune | undefined {
  if (id === TROI_CHO.id) return TROI_CHO;
  return FORTUNES.find((f) => f.id === id) ?? customs.find((f) => f.id === id);
}

/** Số xăm hiện trên que: quẻ có sẵn lấy theo id, quẻ nội bộ đánh số tiếp theo. */
export function stickNumber(f: Fortune, customs: Fortune[]): string {
  if (f.id === TROI_CHO.id) return "?";
  const m = /^q(\d+)$/.exec(f.id);
  if (m) return String(Number(m[1]));
  const i = customs.findIndex((c) => c.id === f.id);
  return i >= 0 ? `NB${i + 1}` : "?";
}

/** Bốc một quẻ, tránh các quẻ trong `avoid` nếu còn quẻ khác. */
export function pickFortune(pool: Fortune[], rng: () => number = Math.random, avoid: string[] = []): Fortune {
  const candidates = pool.filter((f) => !avoid.includes(f.id));
  const list = candidates.length ? candidates : pool;
  return list[Math.floor(rng() * list.length)];
}

/**
 * Xin lại: có xác suất ra quẻ "Trời đã cho mà còn chê", nếu không thì ra một quẻ khác.
 * `avoid` là quẻ hiện tại (một máy) hoặc mọi quẻ đã ra trong phòng (online).
 */
export function rerollFortune(pool: Fortune[], avoid: string | string[], rng: () => number = Math.random): Fortune {
  if (rng() < TROI_CHO_CHANCE) return TROI_CHO;
  return pickFortune(pool, rng, Array.isArray(avoid) ? avoid : [avoid]);
}

/** Đoạn chữ để đọc to quẻ. */
export function speechText(f: Fortune, name: string): string {
  return [
    `Quẻ của ${name}. ${f.rank}. ${f.title}.`,
    f.story ?? "",
    `${f.verse[0]} ${f.verse[1]}`,
    `Lời giải: ${f.meaning}`,
    `Tiền bạc: ${f.money.text}`,
    `Tình duyên: ${f.love.text}`,
    `Công việc: ${f.work.text}`,
    ...(f.extra ?? []).map((e) => `${e.label}: ${e.text}`),
    `Số may mắn: ${f.luckyNumber}. Màu may mắn: ${f.luckyColor}. Món ăn may mắn: ${f.luckyFood}.`,
    f.taboo,
    f.wish ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function shareText(f: Fortune, name: string): string {
  const star = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);
  return [
    `🎋 Quẻ đầu năm của ${name}`,
    `【${f.rank}】 ${f.title}`,
    ...(f.story ? [`📖 ${f.story}`] : []),
    "",
    f.verse[0],
    f.verse[1],
    "",
    `📜 ${f.meaning}`,
    `💰 Tiền ${star(f.money.stars)} ${f.money.text}`,
    `💕 Tình ${star(f.love.stars)} ${f.love.text}`,
    `💼 Việc ${star(f.work.stars)} ${f.work.text}`,
    ...(f.extra ?? []).map((e) => `• ${e.label}: ${e.text}`),
    `🔢 Số ${f.luckyNumber} · 🎨 ${f.luckyColor} · 🍜 ${f.luckyFood}`,
    `🚫 ${f.taboo}`,
    ...(f.wish ? ["", `🧧 ${f.wish}`] : []),
  ].join("\n");
}
