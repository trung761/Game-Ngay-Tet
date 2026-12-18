/** Hạng quẻ, từ cao xuống thấp. Không có quẻ xấu: hạng thấp nhất vẫn là "Tiểu cát". */
export const FORTUNE_RANKS = ["Thượng thượng cát", "Đại cát", "Thượng cát", "Trung cát", "Tiểu cát"] as const;
export type FortuneRank = (typeof FORTUNE_RANKS)[number];

export type Fortune = {
  /** "q01".."q120" cho quẻ có sẵn, "c-..." cho quẻ nội bộ, "troi-cho" cho quẻ đặc biệt. */
  id: string;
  rank: FortuneRank;
  /** Tên quẻ ngắn, ví dụ "Rồng mây hội ngộ". */
  title: string;
  /** Hai câu lục bát: câu 6 chữ và câu 8 chữ. */
  verse: [string, string];
  /** Lời giải hài, 1–3 câu. */
  meaning: string;
  /** Vận tiền / tình / công việc: một câu ngắn và số sao 3–5. */
  money: { text: string; stars: number };
  love: { text: string; stars: number };
  work: { text: string; stars: number };
  luckyNumber: number;
  luckyColor: string;
  luckyFood: string;
  /** Một điều kiêng vui. */
  taboo: string;
  /** Điển tích (như quẻ xăm ở chùa), một câu. */
  story?: string;
  /** Các mặt khác của quẻ: Gia đạo, Sức khoẻ, Học hành, Xuất hành... */
  extra?: { label: string; text: string }[];
  /** Lời chúc Tết gửi người bốc được quẻ. */
  wish?: string;
};
