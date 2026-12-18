// Kiểu dữ liệu dùng chung giữa server (API) và máy người chơi cho chế độ online.
import type { Fortune } from "../fortune-types";
import type { ImpactType, RoundImpact, Treasures } from "../types";

export type Mode = "score" | "wheel" | "fortune";

export const MODE_META: Record<Mode, { label: string; icon: string }> = {
  score: { label: "Tính điểm", icon: "🎲" },
  wheel: { label: "Vòng Quay Lì Xì", icon: "🧧" },
  fortune: { label: "Bốc Thăm Đầu Năm", icon: "🎋" },
};

export const MAX_ROOM_PLAYERS = 10;
export const MAX_NAME_LENGTH = 20;
/** Chủ phòng mất kết nối quá lâu thì người kế tiếp được nhận làm chủ phòng. */
export const HOST_TIMEOUT_MS = 60_000;
export const HEARTBEAT_MS = 20_000;

export type OnlinePlayer = { id: string; name: string; color: string; seat: number; lastSeenAt: number };

/** Trạng thái một phòng gửi về máy người chơi. */
export type RoomSnapshot<G = unknown> = {
  id: string;
  code: string;
  mode: Mode;
  hostId: string;
  /** Người tạo phòng: luôn lấy lại được quyền chủ phòng. */
  ownerId: string;
  version: number;
  me: string;
  players: OnlinePlayer[];
  /** Người đã rời phòng nhưng vẫn còn trong dữ liệu (ván cũ, quẻ cũ). */
  former: Record<string, { name: string; color: string }>;
  serverNow: number;
  expiresAt: number;
  game: G;
};

/** Khi chưa vào phòng: chỉ biết vài thông tin để hiện màn vào phòng. */
export type RoomPreview = { code: string; mode: Mode; playerCount: number; full: boolean };

// ---------- Tính điểm ----------

export type OnlineRound = {
  id: string;
  no: number;
  ranks: Record<string, number>;
  rankPoints: number[];
  impacts: RoundImpact[];
  names: Record<string, string>;
  createdBy: string;
  createdAt: number;
  updatedAt: string;
};

export type ScoreView = {
  gameName: string;
  /** Bảng điểm đang áp dụng cho số người hiện tại. */
  rankPoints: number[];
  /** true nếu chủ phòng tự đặt bảng điểm (không phải mặc định). */
  rankPointsCustom: boolean;
  impactTypes: ImpactType[];
  anyoneCanEdit: boolean;
  rounds: OnlineRound[];
};

// ---------- Vòng Quay Lì Xì ----------

export type SpinView = {
  id: string;
  no: number;
  playerId: string;
  slot: number;
  status: "spinning" | "opened" | "resolved";
  /** Chỉ có khi bao đã được xé. */
  cardId: string | null;
  startedAt: number;
  durationMs: number;
  timerStartAt: number | null;
  note: string;
};

export type WheelView = {
  turn: string | null;
  direction: 1 | -1;
  voting: boolean;
  active: SpinView | null;
  log: SpinView[];
  treasures: Record<string, Treasures>;
  votes: { up: number; down: number; mine: 1 | -1 | null };
  canUndo: boolean;
};

// ---------- Bốc Thăm ----------

export type FortuneDrawView = {
  playerId: string;
  /** Quẻ đang giữ (quẻ xin lại nếu có, không thì quẻ chính). */
  fortuneId: string;
  firstId: string;
  rerolled: boolean;
  at: number;
};

export type FortuneView = {
  customs: Fortune[];
  useCustoms: boolean;
  draws: FortuneDrawView[];
};
