/**
 * Chế độ "Quay mệnh giá": vòng quay ra số tiền lì xì kèm một lời chúc Tết.
 * Có hai cách: số bao có hạn (bốc hết là thôi, như chuẩn bị sẵn từng bao thật)
 * hoặc không giới hạn (số bao chỉ là tỉ lệ ra).
 */

export type Denom = { amount: number; count: number };

export type MoneyLog = { id: string; at: number; name: string | null; amount: number; wish: string };

export type MoneyState = {
  version: 1;
  denoms: Denom[];
  /** true: mỗi lần quay trừ một bao, hết thì thôi. */
  limited: boolean;
  /** Số bao còn lại theo mệnh giá (chỉ dùng khi limited). */
  left: Record<string, number>;
  turn: number;
  log: MoneyLog[];
};

export const MIN_AMOUNT = 1_000;
export const MAX_AMOUNT = 100_000_000;
export const MAX_DENOMS = 10;
export const MAX_COUNT = 99;

export const DEFAULT_DENOMS: Denom[] = [
  { amount: 10_000, count: 6 },
  { amount: 20_000, count: 6 },
  { amount: 50_000, count: 4 },
  { amount: 100_000, count: 3 },
  { amount: 200_000, count: 2 },
  { amount: 500_000, count: 1 },
];

export function initialMoney(): MoneyState {
  return { version: 1, denoms: DEFAULT_DENOMS, limited: true, left: fullLeft(DEFAULT_DENOMS), turn: 0, log: [] };
}

export function fullLeft(denoms: Denom[]): Record<string, number> {
  return Object.fromEntries(denoms.map((d) => [String(d.amount), d.count]));
}

/** Sắp xếp, gộp mệnh giá trùng, bỏ giá trị lạ. */
export function cleanDenoms(list: Denom[]): Denom[] {
  const map = new Map<number, number>();
  for (const d of list) {
    const amount = Math.round(Number(d.amount));
    const count = Math.round(Number(d.count));
    if (!Number.isFinite(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) continue;
    if (!Number.isFinite(count) || count < 0) continue;
    map.set(amount, Math.min(MAX_COUNT, (map.get(amount) ?? 0) + count));
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(0, MAX_DENOMS)
    .map(([amount, count]) => ({ amount, count }));
}

/** Đọc lại trạng thái đã lưu, sai chỗ nào thì dùng mặc định chỗ đó. */
export function sanitizeMoney(raw: unknown): MoneyState {
  const base = initialMoney();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<MoneyState>;
  const denoms = Array.isArray(r.denoms) ? cleanDenoms(r.denoms) : base.denoms;
  const left: Record<string, number> = {};
  for (const d of denoms) {
    const v = Number(r.left?.[String(d.amount)]);
    left[String(d.amount)] = Number.isInteger(v) && v >= 0 ? Math.min(v, d.count) : d.count;
  }
  const log = Array.isArray(r.log)
    ? r.log
        .filter((l) => l && typeof l.amount === "number" && typeof l.wish === "string")
        .slice(0, 100)
        .map((l) => ({ id: String(l.id), at: Number(l.at) || 0, name: typeof l.name === "string" ? l.name : null, amount: l.amount, wish: l.wish }))
    : [];
  return {
    version: 1,
    denoms,
    limited: typeof r.limited === "boolean" ? r.limited : base.limited,
    left,
    turn: Number.isInteger(r.turn) && (r.turn as number) >= 0 ? (r.turn as number) : 0,
    log,
  };
}

/** "50.000đ" */
export function formatVnd(n: number): string {
  return `${Math.round(n).toLocaleString("vi-VN").replace(/,/g, ".")}đ`;
}

/** Nhãn ngắn trên vòng quay: "50K", "1TR", "1,5TR". */
export function shortVnd(n: number): string {
  if (n >= 1_000_000) {
    const v = Math.round((n / 1_000_000) * 10) / 10;
    return `${String(v).replace(".", ",")}TR`;
  }
  const k = Math.round((n / 1000) * 10) / 10;
  return `${String(k).replace(".", ",")}K`;
}

/** Cách đọc thành lời: "50 nghìn đồng", "1 triệu 500 nghìn đồng". */
export function spokenVnd(n: number): string {
  const tr = Math.floor(n / 1_000_000);
  const k = Math.round((n % 1_000_000) / 1000);
  const parts = [tr ? `${tr} triệu` : "", k ? `${k} nghìn` : ""].filter(Boolean);
  return `${parts.join(" ") || "0"} đồng`;
}

/** Các ô trên vòng quay: lặp lại các mệnh giá cho đủ đẹp (tối đa 12 ô). */
export function wheelSlots(denoms: Denom[]): number[] {
  const amounts = denoms.filter((d) => d.count > 0).map((d) => d.amount);
  if (amounts.length === 0) return [];
  const k = Math.max(1, Math.floor(12 / amounts.length));
  return Array.from({ length: k }, () => amounts).flat();
}

/** Số bao còn lại (limited) hoặc tổng tỉ lệ (không giới hạn). */
export function remainingCount(s: MoneyState): number {
  return s.denoms.reduce((sum, d) => sum + (s.limited ? (s.left[String(d.amount)] ?? 0) : d.count), 0);
}

export function budget(denoms: Denom[]): number {
  return denoms.reduce((sum, d) => sum + d.amount * d.count, 0);
}

/**
 * Bốc một mệnh giá theo tỉ lệ số bao (còn lại), rồi chọn một ô trên vòng có mệnh giá đó.
 * Trả null khi đã hết bao.
 */
export function drawMoney(s: MoneyState, rng: () => number = Math.random): { amount: number; slot: number } | null {
  const weights = s.denoms.map((d) => (s.limited ? (s.left[String(d.amount)] ?? 0) : d.count));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  let x = rng() * total;
  let idx = weights.findIndex((w) => (x -= w) < 0);
  if (idx < 0) idx = weights.findLastIndex((w) => w > 0);
  const amount = s.denoms[idx].amount;
  const slots = wheelSlots(s.denoms);
  const matching = slots.map((a, i) => (a === amount ? i : -1)).filter((i) => i >= 0);
  const slot = matching[Math.floor(rng() * matching.length) % matching.length];
  return { amount, slot };
}

/** Trừ một bao khi đã quay ra (chỉ khi limited). */
export function takeEnvelope(s: MoneyState, amount: number): MoneyState {
  if (!s.limited) return s;
  const key = String(amount);
  return { ...s, left: { ...s.left, [key]: Math.max(0, (s.left[key] ?? 0) - 1) } };
}

// ───────────── Lời chúc ─────────────

const WISH_ALL = [
  "Chúc năm mới an khang thịnh vượng, vạn sự như ý, tiền vào như nước sông Đà, tiền ra nhỏ giọt như cà phê phin.",
  "Chúc một năm sức khoẻ dồi dào, gia đình êm ấm, làm đâu thắng đó, đi đâu cũng gặp người tốt.",
  "Năm mới chúc bạn tấn tài tấn lộc, tấn bình an, thêm tuổi mới thêm nhiều niềm vui mới.",
  "Chúc bạn cười nhiều hơn năm cũ, lo ít hơn năm cũ, và ví dày hơn năm cũ một chút.",
  "Chúc xuân này mọi điều mong ước đều thành, mọi chuyến đi đều thuận buồm xuôi gió.",
  "Chúc bạn năm mới công việc hanh thông, tình duyên rực rỡ như hoa đào ngày Tết.",
  "Chúc cả nhà bạn một năm sum vầy, mâm cơm lúc nào cũng đông đủ tiếng cười.",
  "Chúc bạn vạn sự cát tường, bình an từ đầu năm tới cuối năm, từ sáng tới tối.",
  "Năm mới chúc bạn ăn ngon ngủ kỹ, đi làm vui vẻ, về nhà có người chờ cơm.",
  "Chúc bạn một năm may mắn tròn đầy như bánh chưng, ngọt ngào như mứt Tết.",
  "Chúc bạn năm nay gặp toàn chuyện vui, nếu có chuyện buồn thì cũng qua nhanh như gió xuân.",
  "Chúc bạn học gì giỏi nấy, làm gì thành nấy, ước gì được nấy.",
  "Xuân sang chúc bạn lộc đầy nhà, vui đầy cửa, bình an đầy năm.",
  "Chúc bạn năm mới mạnh khoẻ như rồng, nhanh nhẹn như ngựa, thông minh như mèo.",
  "Chúc bạn một năm đủ đầy: đủ tiền tiêu, đủ người thương, đủ thời gian nghỉ ngơi.",
];

const WISH_SMALL = [
  "Lộc nhỏ đầu năm là lộc bền, chúc bạn cả năm tích tiểu thành đại.",
  "Bao này mỏng nhưng tấm lòng dày, chúc bạn năm mới mua gì cũng được giảm giá.",
  "Tiền ít mà tình nhiều, chúc bạn năm nay được nhiều người thương hơn tiền.",
  "Lộc khai xuân để lấy hên, chúc bạn mở hàng đâu đắt đó.",
  "Chúc bạn lộc nhỏ hôm nay sinh lộc lớn ngày mai, cuối năm nhìn lại ví tự hào.",
  "Đồng tiền đầu năm cất vào ví giữ lộc, chúc bạn cả năm không bao giờ cạn ví.",
];

const WISH_MID = [
  "Lộc vừa tay vừa ý, chúc bạn năm nay việc gì cũng vừa vặn, suôn sẻ.",
  "Chúc bạn lương tăng đều như số lì xì này, thưởng về đúng hẹn.",
  "Bao lì xì đẹp số, chúc bạn một năm đẹp người, đẹp nết, đẹp cả ví.",
  "Chúc bạn năm mới tiền vào đều đặn như tháng nào cũng có ngày lĩnh lương.",
  "Lộc này đủ một bữa lẩu, chúc bạn cả năm có hội bạn ngồi cùng.",
  "Chúc bạn năm mới làm ăn phát đạt, tiền vào cửa trước, may mắn vào cửa sau.",
];

const WISH_BIG = [
  "Trúng lộc to! Chúc bạn năm nay phát tài phát lộc, đến Thần Tài cũng phải nể.",
  "Bao lì xì nặng tay, chúc bạn cả năm tiền đầy túi, tình đầy tim.",
  "Lộc lớn đầu năm, chúc bạn mua nhà mua xe, làm gì cũng có lời.",
  "Chúc mừng người nhận bao to nhất! Năm nay chắc chắn là năm của bạn.",
  "Lộc về như lũ, chúc bạn làm ăn thuận lợi, tiền vô như nước, nhớ khao cả nhóm.",
  "Chúc bạn đại cát đại lợi, của cải đầy kho, năm sau lì xì lại cho cả nhóm.",
];

export const WISHES = { all: WISH_ALL, small: WISH_SMALL, mid: WISH_MID, big: WISH_BIG };

/** Mọi lời chúc theo một thứ tự cố định: máy chủ chỉ đọc câu theo số thứ tự này. */
export const ALL_WISHES: string[] = [...WISH_ALL, ...WISH_SMALL, ...WISH_MID, ...WISH_BIG];
export const wishIndex = (wish: string): number => ALL_WISHES.indexOf(wish);

/** Câu đọc to khi mở bao. */
export function lixiSpeech(amount: number, wish: string, name: string | null): { text: string; pitch: number; pauseAfter?: number }[] {
  return [
    { text: `${name ? `${name} nhận được` : "Bao lì xì"} ${spokenVnd(amount)}!`, pitch: 1.15, pauseAfter: 500 },
    { text: wish, pitch: 1.05 },
  ];
}

/** Chọn một lời chúc hợp với mệnh giá, tránh lặp lại câu vừa dùng. */
export function pickWish(amount: number, rng: () => number = Math.random, avoid: string[] = []): string {
  const tier = amount >= 200_000 ? WISH_BIG : amount >= 50_000 ? WISH_MID : WISH_SMALL;
  const pool = [...tier, ...WISH_ALL];
  const fresh = pool.filter((w) => !avoid.includes(w));
  const list = fresh.length ? fresh : pool;
  return list[Math.floor(rng() * list.length) % list.length];
}
