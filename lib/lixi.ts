import type { TreasureKind, Treasures } from "./types";

export type CardType = "thuong" | "phat" | "thuThach" | "dacBiet";
export type Rarity = "thuong" | "hiem" | "cucHiem";
export type SpecialEffect = "treasure" | "allTreasures" | "swapTreasures" | "stealTreasure" | "extraTurn" | "reverse";

export type LixiCard = {
  id: string;
  type: CardType;
  rarity: Rarity;
  title: string;
  text: string;
  /** Thử thách: số giây đếm ngược và hình phạt nếu không đạt. */
  seconds?: number;
  failText?: string;
  /** Thẻ đặc biệt. */
  effect?: SpecialEffect;
  treasure?: TreasureKind;
};

export const TYPE_META: Record<CardType, { label: string; icon: string; bg: string; text: string }> = {
  thuong: { label: "Thưởng", icon: "🎁", bg: "from-emerald-500 to-green-700", text: "text-emerald-700" },
  phat: { label: "Phạt", icon: "😈", bg: "from-rose-500 to-red-700", text: "text-red-700" },
  thuThach: { label: "Thử thách", icon: "⏱️", bg: "from-sky-500 to-blue-700", text: "text-blue-700" },
  dacBiet: { label: "Đặc biệt", icon: "🔮", bg: "from-violet-500 to-purple-700", text: "text-purple-700" },
};

export const RARITY_META: Record<Rarity, { label: string; weight: number; stars: string }> = {
  thuong: { label: "Thường", weight: 10, stars: "★" },
  hiem: { label: "Hiếm", weight: 4, stars: "★★" },
  cucHiem: { label: "Cực hiếm", weight: 2.5, stars: "★★★" },
};

export const TREASURE_META: Record<TreasureKind, { name: string; icon: string; desc: string }> = {
  kimBai: { name: "Kim bài miễn phạt", icon: "🛡️", desc: "Bỏ qua một lần bị phạt." },
  nhanDoi: { name: "Bùa nhân đôi", icon: "✨", desc: "Nhận gấp đôi một lần được thưởng." },
  chuyenHoa: { name: "Chuyển hoạ", icon: "🔄", desc: "Đẩy một lần bị phạt sang người khác." },
};

export const TREASURE_KINDS: TreasureKind[] = ["kimBai", "nhanDoi", "chuyenHoa"];

export const LIXI_CARDS: LixiCard[] = [
  // ---------- Thưởng ----------
  { id: "t1", type: "thuong", rarity: "cucHiem", title: "Thần Tài gõ cửa", text: "Cả bàn đồng thanh hô “Phát tài phát lộc!”, rồi mỗi người mời bạn một món ăn vặt trên bàn." },
  { id: "t2", type: "thuong", rarity: "hiem", title: "Lộc biếc mai vàng", text: "Chỉ định một người làm trợ lý của bạn đến hết vòng sau: rót nước, bóc hạt dưa, quạt mát." },
  { id: "t3", type: "thuong", rarity: "thuong", title: "Bao lì xì dày cộp", text: "Chọn một người phải khen bạn 3 câu, không được trùng ý." },
  { id: "t4", type: "thuong", rarity: "thuong", title: "Miễn hỏi thăm", text: "Hết vòng sau không ai được hỏi bạn “bao giờ cưới”, “lương bao nhiêu”. Ai lỡ hỏi thì uống một ngụm." },
  { id: "t5", type: "thuong", rarity: "thuong", title: "Ông bà khen ngoan", text: "Chỉ định một người uống một ngụm thay bạn vào bất cứ lúc nào trong vòng này." },
  { id: "t6", type: "thuong", rarity: "thuong", title: "Mứt gừng ngọt lịm", text: "Bạn chọn một bài hát, cả nhóm phải hát chung một đoạn." },
  { id: "t7", type: "thuong", rarity: "hiem", title: "Xuất hành giờ đẹp", text: "Bạn chọn người quay lượt kế tiếp, người đó phải hô to tên bạn trước khi quay." },
  { id: "t8", type: "thuong", rarity: "thuong", title: "Phong bao đỏ thắm", text: "Hai người ngồi hai bên đấm lưng cho bạn 10 giây (nhẹ tay thôi)." },

  // ---------- Phạt ----------
  { id: "p1", type: "phat", rarity: "hiem", title: "Lì xì nhầm người", text: "Bao này là của người bên phải! Chúc Tết họ một câu thật dài, thật ngọt, không được ngập ngừng." },
  { id: "p2", type: "phat", rarity: "thuong", title: "Bị hỏi “bao giờ cưới”", text: "Trả lời câu hỏi đó thật nghiêm túc trong 20 giây trước cả nhóm." },
  { id: "p3", type: "phat", rarity: "thuong", title: "Ăn hết đĩa mứt", text: "Uống một ngụm lớn cho trôi hết chỗ mứt đã ăn vụng." },
  { id: "p4", type: "phat", rarity: "thuong", title: "Vé rửa cốc", text: "Bạn nhận vé dọn bàn và rửa cốc sau cuộc chơi. Cả nhóm làm chứng." },
  { id: "p5", type: "phat", rarity: "thuong", title: "Xông đất hụt", text: "Đi ra cửa rồi bước vào lại, chúc cả nhà một câu thật trang trọng như người xông đất." },
  { id: "p6", type: "phat", rarity: "thuong", title: "Pháo lép", text: "Giả tiếng pháo nổ thật to 3 lần. Nếu cả nhóm không ai cười thì làm thêm lần nữa." },
  { id: "p7", type: "phat", rarity: "hiem", title: "Quét nhà mùng Một", text: "Lỡ quét hết lộc ra cửa: nhảy một điệu “dọn nhà” 15 giây cho cả nhóm xem." },
  { id: "p8", type: "phat", rarity: "cucHiem", title: "Cháy túi đầu năm", text: "Phạt gấp đôi: uống hai ngụm và kể kỷ niệm Tết đáng xấu hổ nhất của bạn." },

  // ---------- Thử thách ----------
  { id: "c1", type: "thuThach", rarity: "thuong", title: "Chúc Tết có vần", text: "Đọc một lời chúc Tết bốn câu có vần.", seconds: 30, failText: "Uống một ngụm." },
  { id: "c2", type: "thuThach", rarity: "thuong", title: "Năm món ngày Tết", text: "Kể tên 5 món ăn ngày Tết, không được ấp úng quá 3 giây.", seconds: 15, failText: "Uống một ngụm." },
  { id: "c3", type: "thuThach", rarity: "thuong", title: "Hát chữ “xuân”", text: "Hát một đoạn bài hát có chữ “xuân”.", seconds: 30, failText: "Hát lại bài “Ngày Tết quê em”… hoặc uống một ngụm." },
  { id: "c4", type: "thuThach", rarity: "thuong", title: "Hạc đứng một chân", text: "Đứng một chân và kể tên 5 loài hoa ngày Tết.", seconds: 30, failText: "Uống một ngụm." },
  { id: "c5", type: "thuThach", rarity: "hiem", title: "Cao thủ hạt dưa", text: "Tách 5 hạt dưa (hoặc hạt hướng dương) mà không dùng răng.", seconds: 30, failText: "Bóc hạt cho cả bàn đến hết vòng sau." },
  { id: "c6", type: "thuThach", rarity: "thuong", title: "Mặt lạnh như tiền", text: "Giữ mặt nghiêm trong lúc cả nhóm chọc cười.", seconds: 20, failText: "Uống một ngụm." },
  { id: "c7", type: "thuThach", rarity: "hiem", title: "Diễn câm gói bánh chưng", text: "Diễn tả cảnh gói bánh chưng mà không nói lời nào. Người bên trái phải đoán ra.", seconds: 45, failText: "Cả hai cùng uống một ngụm." },
  { id: "c8", type: "thuThach", rarity: "cucHiem", title: "Thần chú phát tài", text: "Nói nhanh 3 lần liền không vấp: “Năm mới phát tài, phát lộc, phát cả phát phì”.", seconds: 20, failText: "Uống hai ngụm." },

  // ---------- Đặc biệt ----------
  { id: "s1", type: "dacBiet", rarity: "hiem", title: "Kim bài miễn phạt", text: "Cất Kim bài vào túi. Lần sau bị phạt có thể dùng để bỏ qua.", effect: "treasure", treasure: "kimBai" },
  { id: "s2", type: "dacBiet", rarity: "hiem", title: "Bùa nhân đôi", text: "Cất Bùa nhân đôi vào túi. Lần sau được thưởng có thể dùng để nhận gấp đôi.", effect: "treasure", treasure: "nhanDoi" },
  { id: "s3", type: "dacBiet", rarity: "hiem", title: "Chuyển hoạ", text: "Cất bùa Chuyển hoạ vào túi. Lần sau bị phạt có thể đẩy sang người khác.", effect: "treasure", treasure: "chuyenHoa" },
  { id: "s4", type: "dacBiet", rarity: "cucHiem", title: "Đổi vận", text: "Chọn một người để đổi toàn bộ bảo vật với họ.", effect: "swapTreasures" },
  { id: "s5", type: "dacBiet", rarity: "hiem", title: "Cướp lộc", text: "Chọn một người, lấy ngẫu nhiên một bảo vật của họ.", effect: "stealTreasure" },
  { id: "s6", type: "dacBiet", rarity: "thuong", title: "Quay thêm lượt", text: "Lộc đến dồn dập: bạn được quay thêm một lượt nữa.", effect: "extraTurn" },
  { id: "s7", type: "dacBiet", rarity: "thuong", title: "Đảo chiều", text: "Thứ tự lượt chơi đổi chiều kể từ bây giờ.", effect: "reverse" },
  { id: "s8", type: "dacBiet", rarity: "cucHiem", title: "Lộc trời cho", text: "Nhận ngay cả ba bảo vật: Kim bài, Bùa nhân đôi và Chuyển hoạ.", effect: "allTreasures" },
];

export const CARD_BY_ID = new Map(LIXI_CARDS.map((c) => [c.id, c]));

/** Bốc một thẻ theo độ hiếm. rng trả về số trong [0, 1). */
export function drawCard(cards: LixiCard[] = LIXI_CARDS, rng: () => number = Math.random): LixiCard {
  const total = cards.reduce((s, c) => s + RARITY_META[c.rarity].weight, 0);
  let x = rng() * total;
  for (const c of cards) {
    x -= RARITY_META[c.rarity].weight;
    if (x < 0) return c;
  }
  return cards[cards.length - 1];
}

export function emptyTreasures(): Treasures {
  return { kimBai: 0, nhanDoi: 0, chuyenHoa: 0 };
}

export function treasuresOf(all: Record<string, Treasures>, playerId: string): Treasures {
  return all[playerId] ?? emptyTreasures();
}

export function countTreasures(t: Treasures): number {
  return t.kimBai + t.nhanDoi + t.chuyenHoa;
}

export function addTreasure(all: Record<string, Treasures>, playerId: string, kind: TreasureKind, n = 1): Record<string, Treasures> {
  const cur = treasuresOf(all, playerId);
  return { ...all, [playerId]: { ...cur, [kind]: Math.max(0, cur[kind] + n) } };
}

export function spendTreasure(all: Record<string, Treasures>, playerId: string, kind: TreasureKind): Record<string, Treasures> {
  if (treasuresOf(all, playerId)[kind] <= 0) throw new Error("Không có bảo vật này");
  return addTreasure(all, playerId, kind, -1);
}

export function swapTreasures(all: Record<string, Treasures>, a: string, b: string): Record<string, Treasures> {
  return { ...all, [a]: { ...treasuresOf(all, b) }, [b]: { ...treasuresOf(all, a) } };
}

/** Lấy ngẫu nhiên một bảo vật của `from` cho `to`. Trả về loại bảo vật lấy được (null nếu `from` không có gì). */
export function stealTreasure(
  all: Record<string, Treasures>,
  from: string,
  to: string,
  rng: () => number = Math.random,
): { treasures: Record<string, Treasures>; kind: TreasureKind | null } {
  const src = treasuresOf(all, from);
  const pool: TreasureKind[] = TREASURE_KINDS.flatMap((k) => Array<TreasureKind>(src[k]).fill(k));
  if (pool.length === 0) return { treasures: all, kind: null };
  const kind = pool[Math.floor(rng() * pool.length)];
  return { treasures: addTreasure(addTreasure(all, from, kind, -1), to, kind, 1), kind };
}

/** Bảo vật có thể dùng khi bị phạt. */
export function penaltyOptions(t: Treasures): TreasureKind[] {
  return (["kimBai", "chuyenHoa"] as TreasureKind[]).filter((k) => t[k] > 0);
}

export function nextTurn(turn: number, direction: 1 | -1, playerCount: number): number {
  if (playerCount <= 0) return 0;
  return (((turn + direction) % playerCount) + playerCount) % playerCount;
}

// ---------------------------------------------------------------------
// Xử lý kết quả một thẻ: dùng chung cho chế độ một máy và server online.
// ---------------------------------------------------------------------

/** Lựa chọn của người quay sau khi lật thẻ. */
export type ResolveChoice = {
  /** Bị phạt: "kimBai" | "chuyenHoa". Được thưởng: "nhanDoi". */
  useTreasure?: TreasureKind | null;
  /** Người nhận Chuyển hoạ, hoặc người bị Đổi vận / Cướp lộc. */
  target?: string | null;
  /** Thử thách: đạt hay không. */
  challenge?: "pass" | "fail" | null;
};

/** Thay đổi bảo vật, để server ghi vào wheel_items (và hoàn tác được). */
export type TreasureOp =
  | { op: "add"; playerId: string; kind: TreasureKind }
  | { op: "use"; playerId: string; kind: TreasureKind }
  | { op: "move"; from: string; to: string; kind: TreasureKind }
  | { op: "swap"; a: string; b: string };

export type Resolution = {
  treasures: Record<string, Treasures>;
  ops: TreasureOp[];
  note: string;
  extraTurn: boolean;
  reverse: boolean;
};

export class ChoiceError extends Error {}

/** Thẻ này có phải là bị phạt không (thẻ phạt, hoặc thử thách không đạt). */
export function isPenalty(card: LixiCard, choice: ResolveChoice): boolean {
  return card.type === "phat" || (card.type === "thuThach" && choice.challenge === "fail");
}

/**
 * Áp dụng một thẻ cho người quay. Ném ChoiceError nếu lựa chọn không hợp lệ
 * (không có bảo vật, chọn sai người...). rng chỉ dùng cho Cướp lộc.
 */
export function resolveCard(
  card: LixiCard,
  playerId: string,
  treasures: Record<string, Treasures>,
  choice: ResolveChoice,
  names: Record<string, string>,
  rng: () => number = Math.random,
): Resolution {
  const name = (id: string) => names[id] ?? "?";
  const mine = treasuresOf(treasures, playerId);
  const others = Object.keys(names).filter((id) => id !== playerId);
  const base: Resolution = { treasures, ops: [], note: "", extraTurn: false, reverse: false };
  const needTarget = (filter?: (id: string) => boolean) => {
    const t = choice.target;
    if (!t || !others.includes(t) || (filter && !filter(t))) throw new ChoiceError("Chọn người không hợp lệ");
    return t;
  };

  if (card.type === "thuThach" && choice.challenge !== "pass" && choice.challenge !== "fail") {
    throw new ChoiceError("Chưa chấm thử thách");
  }

  if (isPenalty(card, choice)) {
    const prefix = card.type === "thuThach" ? "Thử thách không đạt: " : "";
    if (choice.useTreasure === "kimBai") {
      if (mine.kimBai <= 0) throw new ChoiceError("Không có Kim bài");
      return {
        ...base,
        treasures: spendTreasure(treasures, playerId, "kimBai"),
        ops: [{ op: "use", playerId, kind: "kimBai" }],
        note: `${prefix}Dùng Kim bài miễn phạt`,
      };
    }
    if (choice.useTreasure === "chuyenHoa") {
      if (mine.chuyenHoa <= 0) throw new ChoiceError("Không có Chuyển hoạ");
      const t = needTarget();
      return {
        ...base,
        treasures: spendTreasure(treasures, playerId, "chuyenHoa"),
        ops: [{ op: "use", playerId, kind: "chuyenHoa" }],
        note: `${prefix}Chuyển hoạ sang ${name(t)}`,
      };
    }
    if (choice.useTreasure) throw new ChoiceError("Bảo vật này không dùng khi bị phạt");
    return { ...base, note: `${prefix}Chịu phạt` };
  }

  if (card.type === "thuThach") return { ...base, note: "Thử thách: đạt" };

  if (card.type === "thuong") {
    if (choice.useTreasure === "nhanDoi") {
      if (mine.nhanDoi <= 0) throw new ChoiceError("Không có Bùa nhân đôi");
      return {
        ...base,
        treasures: spendTreasure(treasures, playerId, "nhanDoi"),
        ops: [{ op: "use", playerId, kind: "nhanDoi" }],
        note: "Thưởng ×2 (Bùa nhân đôi)",
      };
    }
    if (choice.useTreasure) throw new ChoiceError("Bảo vật này không dùng khi được thưởng");
    return { ...base, note: "Nhận thưởng" };
  }

  // Thẻ đặc biệt
  switch (card.effect) {
    case "treasure": {
      const kind = card.treasure as TreasureKind;
      return {
        ...base,
        treasures: addTreasure(treasures, playerId, kind),
        ops: [{ op: "add", playerId, kind }],
        note: `Nhận ${TREASURE_META[kind].name}`,
      };
    }
    case "allTreasures": {
      let t = treasures;
      for (const k of TREASURE_KINDS) t = addTreasure(t, playerId, k);
      return { ...base, treasures: t, ops: TREASURE_KINDS.map((kind) => ({ op: "add", playerId, kind })), note: "Nhận cả ba bảo vật" };
    }
    case "swapTreasures": {
      if (!choice.target) return { ...base, note: "Không đổi vận" };
      const t = needTarget();
      return {
        ...base,
        treasures: swapTreasures(treasures, playerId, t),
        ops: [{ op: "swap", a: playerId, b: t }],
        note: `Đổi vận với ${name(t)}`,
      };
    }
    case "stealTreasure": {
      const victims = others.filter((id) => countTreasures(treasuresOf(treasures, id)) > 0);
      if (victims.length === 0) return { ...base, note: "Cướp lộc: không ai có bảo vật" };
      const t = needTarget((id) => victims.includes(id));
      const r = stealTreasure(treasures, t, playerId, rng);
      if (!r.kind) return { ...base, note: "Cướp lộc hụt" };
      return {
        ...base,
        treasures: r.treasures,
        ops: [{ op: "move", from: t, to: playerId, kind: r.kind }],
        note: `Cướp ${TREASURE_META[r.kind].name} của ${name(t)}`,
      };
    }
    case "extraTurn":
      return { ...base, note: "Quay thêm lượt", extraTurn: true };
    case "reverse":
      return { ...base, note: "Đảo chiều lượt chơi", reverse: true };
    default:
      return base;
  }
}

/** Bốc thẻ và ô dừng của vòng quay. */
export function drawSpin(rng: () => number = Math.random): { card: LixiCard; slot: number } {
  const card = drawCard(LIXI_CARDS, rng);
  return { card, slot: Math.floor(rng() * 8) };
}

/** card_id lưu trong wheel_items cho từng loại bảo vật. */
export const TREASURE_CARD_ID: Record<TreasureKind, string> = { kimBai: "s1", nhanDoi: "s2", chuyenHoa: "s3" };
export const CARD_TREASURE: Record<string, TreasureKind> = { s1: "kimBai", s2: "nhanDoi", s3: "chuyenHoa" };
