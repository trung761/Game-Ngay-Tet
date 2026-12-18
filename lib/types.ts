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
  /** Hướng dẫn / luật chơi riêng của nhóm (chữ tự do). */
  guide: string;
  players: Player[];
  rankPoints: number[];
  impactTypes: ImpactType[];
  rounds: Round[];
  history: HistoryEntry[];
};
