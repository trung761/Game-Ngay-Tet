import { defaultRankPoints } from "./scoring";
import type { AppState, HistoryEntry, ImpactType, Player, Round } from "./types";
import { PLAYER_COLORS } from "./colors";

export const MAX_GUIDE_LENGTH = 3000;
export const STORAGE_KEY = "tinh-diem-tro-choi";
export const CURRENT_VERSION = 2;

export function initialState(): AppState {
  return {
    version: CURRENT_VERSION,
    gameName: "ABC",
    guide: "",
    players: [],
    rankPoints: [],
    impactTypes: [
      { id: "impact-a", name: "Tác động A", points: 5 },
      { id: "impact-b", name: "Tác động B", points: 10 },
    ],
    rounds: [],
    history: [],
  };
}

type AnyObj = Record<string, unknown>;
const isObj = (v: unknown): v is AnyObj => typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);
const num = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);

/**
 * Các bước nâng cấp dữ liệu: migrations[v] chuyển dữ liệu từ version v lên v+1.
 * Khi đổi cấu trúc, tăng CURRENT_VERSION và thêm một bước ở đây.
 */
const migrations: Record<number, (d: AnyObj) => AnyObj> = {
  // 0: dữ liệu không có trường version (bản thử nghiệm) → coi như version 1.
  0: (d) => ({ ...d, version: 1 }),
  // 1 → 2: thêm ô hướng dẫn / luật chơi.
  1: (d) => ({ ...d, version: 2, guide: typeof d.guide === "string" ? d.guide : "" }),
};

/** Đọc dữ liệu bất kỳ (localStorage hoặc file JSON), nâng cấp và làm sạch. Ném lỗi nếu không đọc được. */
export function migrate(raw: unknown): AppState {
  if (!isObj(raw)) throw new Error("Dữ liệu không đúng định dạng");
  let data: AnyObj = raw;
  let v = num(data.version, 0);
  if (v > CURRENT_VERSION) throw new Error("Dữ liệu từ phiên bản app mới hơn, hãy cập nhật app");
  while (v < CURRENT_VERSION) {
    const step = migrations[v];
    if (!step) throw new Error(`Không nâng cấp được dữ liệu version ${v}`);
    data = step(data);
    v = num(data.version, v + 1);
  }
  return sanitize(data);
}

function sanitize(d: AnyObj): AppState {
  const base = initialState();
  const players: Player[] = arr(d.players)
    .filter(isObj)
    .map((p, i) => ({
      id: str(p.id) || `player-${i}`,
      name: str(p.name, `Người ${i + 1}`),
      color: str(p.color) || PLAYER_COLORS[i % PLAYER_COLORS.length],
    }))
    .slice(0, 10);
  const n = players.length;
  let rankPoints = arr(d.rankPoints).map((x) => num(x));
  if (rankPoints.length !== n) rankPoints = defaultRankPoints(n);

  const impactTypes: ImpactType[] = isObj(d) && Array.isArray(d.impactTypes)
    ? d.impactTypes.filter(isObj).map((t, i) => ({
        id: str(t.id) || `impact-${i}`,
        name: str(t.name, `Tác động ${i + 1}`),
        points: Math.abs(num(t.points, 5)) || 5,
      }))
    : base.impactTypes;

  const rounds: Round[] = arr(d.rounds)
    .filter(isObj)
    .map((r, i) => ({
      id: str(r.id) || `round-${i}`,
      createdAt: num(r.createdAt, Date.now()),
      ranks: isObj(r.ranks) ? Object.fromEntries(Object.entries(r.ranks).map(([k, v]) => [k, num(v)])) : {},
      rankPoints: Array.isArray(r.rankPoints) ? r.rankPoints.map((x) => num(x)) : rankPoints,
      impacts: arr(r.impacts)
        .filter(isObj)
        .map((im, j) => ({
          id: str(im.id) || `imp-${i}-${j}`,
          typeId: typeof im.typeId === "string" ? im.typeId : null,
          name: str(im.name, "Tác động"),
          points: num(im.points),
          gainerId: typeof im.gainerId === "string" ? im.gainerId : null,
          loserId: typeof im.loserId === "string" ? im.loserId : null,
        })),
    }));

  const history: HistoryEntry[] = arr(d.history)
    .filter(isObj)
    .map((h, i) => ({
      id: str(h.id) || `history-${i}`,
      savedAt: num(h.savedAt),
      gameName: str(h.gameName),
      roundCount: num(h.roundCount),
      results: arr(h.results)
        .filter(isObj)
        .map((x) => ({
          name: str(x.name),
          color: str(x.color, "#475569"),
          total: num(x.total),
          rank: typeof x.rank === "number" ? x.rank : null,
        })),
    }));

  return {
    version: CURRENT_VERSION,
    gameName: str(d.gameName, base.gameName),
    guide: str(d.guide).slice(0, MAX_GUIDE_LENGTH),
    players,
    rankPoints,
    impactTypes,
    rounds,
    history,
  };
}

export function loadState(): AppState {
  if (typeof window === "undefined") return initialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    return migrate(JSON.parse(raw));
  } catch (e) {
    console.error("Không đọc được dữ liệu cũ", e);
    return initialState();
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Không lưu được dữ liệu", e);
  }
}
