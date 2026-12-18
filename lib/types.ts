import type { Fortune } from "./fortune-types";

export type Player = {
  id: string;
  name: string;
  color: string;
};

export type ImpactType = {
  id: string;
  name: string;
  points: number;
};

/** Một tác động trong ván. Lưu lại tên + điểm tại thời điểm chơi. */
export type RoundImpact = {
  id: string;
  typeId: string | null;
  name: string;
  points: number;
  gainerId: string | null;
  loserId: string | null;
};

export type Round = {
  id: string;
  createdAt: number;
  /** playerId -> hạng (1..N) */
  ranks: Record<string, number>;
  /** Bảng điểm theo hạng lúc lưu ván (index 0 = hạng 1). */
  rankPoints: number[];
  impacts: RoundImpact[];
};

export type HistoryEntry = {
  id: string;
  savedAt: number;
  gameName: string;
  roundCount: number;
  results: { name: string; color: string; total: number; rank: number | null }[];
};

export type AppState = {
  version: number;
  gameName: string;
  players: Player[];
  rankPoints: number[];
  impactTypes: ImpactType[];
  rounds: Round[];
  history: HistoryEntry[];
  lixi: LixiState;
  fortune: FortuneState;
};

// ---------- Vòng Quay Lì Xì ----------

export type TreasureKind = "kimBai" | "nhanDoi" | "chuyenHoa";
export type Treasures = Record<TreasureKind, number>;

export type LixiLogEntry = {
  id: string;
  at: number;
  playerId: string;
  cardId: string;
  /** Kết quả ngắn, ví dụ "Dùng Kim bài", "Thử thách: đạt". */
  note: string;
};

export type LixiState = {
  /** Vị trí người đang tới lượt trong danh sách người chơi. */
  turn: number;
  /** 1 = theo thứ tự danh sách, -1 = đảo chiều. */
  direction: 1 | -1;
  /** playerId -> số bảo vật đang giữ. */
  treasures: Record<string, Treasures>;
  /** Bật chế độ cả nhóm bấm 👍 / 👎 để chấm thử thách. */
  voting: boolean;
  sound: boolean;
  log: LixiLogEntry[];
};

// ---------- Bốc Thăm Đầu Năm ----------

export type FortuneDraw = {
  id: string;
  at: number;
  /** playerId, hoặc "me" khi chưa có người chơi. */
  playerId: string;
  playerName: string;
  color: string;
  fortuneId: string;
  /** Đã dùng lượt xin lại chưa. */
  rerolled: boolean;
};

export type FortuneState = {
  /** Quẻ nội bộ do nhóm tự thêm. */
  customs: Fortune[];
  useCustoms: boolean;
  draws: FortuneDraw[];
};
