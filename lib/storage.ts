import { defaultRankPoints } from "./scoring";
import type { AppState, FortuneDraw, FortuneState, HistoryEntry, ImpactType, LixiState, Player, Round, Treasures } from "./types";
import { FORTUNE_RANKS, type Fortune, type FortuneRank } from "./fortune-types";
import { PLAYER_COLORS } from "./colors";

export const STORAGE_KEY = "tinh-diem-tro-choi";
export const CURRENT_VERSION = 3;

export function initialState(): AppState {
  return {
    version: CURRENT_VERSION,
    gameName: "ABC",
    players: [],
    rankPoints: [],
    impactTypes: [
      { id: "impact-a", name: "Tác động A", points: 5 },
      { id: "impact-b", name: "Tác động B", points: 10 },
    ],
    rounds: [],
    history: [],
    lixi: initialLixi(),
    fortune: initialFortune(),
  };
}

export function initialLixi(): LixiState {
  return { turn: 0, direction: 1, treasures: {}, voting: false, sound: true, log: [] };
}

export function initialFortune(): FortuneState {
  return { customs: [], useCustoms: true, draws: [] };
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
  // 1 → 2: không đổi cấu trúc (bản 2 từng có trường `guide`, nay đã bỏ; trường thừa bị lược khi đọc).
  1: (d) => ({ ...d, version: 2 }),
  // 2 → 3: thêm Vòng Quay Lì Xì và Bốc Thăm Đầu Năm.
  2: (d) => ({ ...d, version: 3, lixi: initialLixi(), fortune: initialFortune() }),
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
    players,
    rankPoints,
    impactTypes,
    rounds,
    history,
    lixi: sanitizeLixi(d.lixi),
    fortune: sanitizeFortune(d.fortune),
  };
}

const clampStars = (v: unknown) => Math.min(5, Math.max(1, Math.round(num(v, 4))));
const vanOf = (v: unknown) => (isObj(v) ? { text: str(v.text), stars: clampStars(v.stars) } : { text: "", stars: 4 });

function sanitizeLixi(v: unknown): LixiState {
  const base = initialLixi();
  if (!isObj(v)) return base;
  const treasures: Record<string, Treasures> = {};
  if (isObj(v.treasures)) {
    for (const [pid, t] of Object.entries(v.treasures)) {
      if (!isObj(t)) continue;
      treasures[pid] = {
        kimBai: Math.max(0, Math.floor(num(t.kimBai))),
        nhanDoi: Math.max(0, Math.floor(num(t.nhanDoi))),
        chuyenHoa: Math.max(0, Math.floor(num(t.chuyenHoa))),
      };
    }
  }
  return {
    turn: Math.max(0, Math.floor(num(v.turn))),
    direction: v.direction === -1 ? -1 : 1,
    treasures,
    voting: v.voting === true,
    sound: v.sound !== false,
    log: arr(v.log)
      .filter(isObj)
      .map((l, i) => ({ id: str(l.id) || `log-${i}`, at: num(l.at), playerId: str(l.playerId), cardId: str(l.cardId), note: str(l.note) }))
      .slice(0, 50),
  };
}

export function sanitizeFortuneItem(f: AnyObj, i = 0): Fortune {
  const verse = arr(f.verse).map((x) => str(x));
  const rank = (FORTUNE_RANKS as readonly string[]).includes(str(f.rank)) ? (str(f.rank) as FortuneRank) : "Trung cát";
  return {
    id: str(f.id) || `c-${i}`,
    rank,
    title: str(f.title, "Quẻ nội bộ"),
    verse: [verse[0] ?? "", verse[1] ?? ""],
    meaning: str(f.meaning),
    money: vanOf(f.money),
    love: vanOf(f.love),
    work: vanOf(f.work),
    luckyNumber: Math.floor(num(f.luckyNumber, 8)),
    luckyColor: str(f.luckyColor),
    luckyFood: str(f.luckyFood),
    taboo: str(f.taboo),
  };
}

function sanitizeFortune(v: unknown): FortuneState {
  const base = initialFortune();
  if (!isObj(v)) return base;
  const draws: FortuneDraw[] = arr(v.draws)
    .filter(isObj)
    .map((dr, i) => ({
      id: str(dr.id) || `draw-${i}`,
      at: num(dr.at),
      playerId: str(dr.playerId),
      playerName: str(dr.playerName),
      color: str(dr.color, "#475569"),
      fortuneId: str(dr.fortuneId),
      rerolled: dr.rerolled === true,
    }));
  return {
    customs: arr(v.customs).filter(isObj).map(sanitizeFortuneItem).slice(0, 200),
    useCustoms: v.useCustoms !== false,
    draws,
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
