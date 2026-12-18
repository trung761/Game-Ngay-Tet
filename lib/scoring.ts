import type { Player, Round, RoundImpact } from "./types";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const MAX_IMPACT_TYPES = 20;

/**
 * Bảng điểm mặc định theo hạng cho N người.
 * k = floor(N/2); hạng r <= k được 5*(k-r+1); hạng N-r+1 bị trừ đối xứng; N lẻ thì hạng giữa = 0.
 */
export function defaultRankPoints(n: number): number[] {
  const k = Math.floor(n / 2);
  const pts = new Array<number>(n).fill(0);
  for (let r = 1; r <= k; r++) {
    const p = 5 * (k - r + 1);
    pts[r - 1] = p;
    pts[n - r] = -p;
  }
  return pts;
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

export function validateRankPoints(points: number[], n: number): string[] {
  const errors: string[] = [];
  if (points.length !== n) errors.push(`Bảng điểm phải có đúng ${n} hạng`);
  if (points.some((p) => !Number.isFinite(p) || !Number.isInteger(p))) errors.push("Điểm theo hạng phải là số nguyên");
  else if (sum(points) !== 0) errors.push(`Tổng điểm theo hạng phải bằng 0 (đang là ${sum(points)})`);
  return errors;
}

export function validatePlayerNames(names: string[]): string[] {
  const errors: string[] = [];
  if (names.length < MIN_PLAYERS) errors.push(`Cần ít nhất ${MIN_PLAYERS} người chơi`);
  if (names.length > MAX_PLAYERS) errors.push(`Tối đa ${MAX_PLAYERS} người chơi`);
  if (names.some((n) => n.trim() === "")) errors.push("Tên người chơi không được để trống");
  const seen = new Set<string>();
  for (const n of names) {
    const key = n.trim().toLocaleLowerCase("vi");
    if (key && seen.has(key)) {
      errors.push(`Trùng tên: "${n.trim()}"`);
      break;
    }
    seen.add(key);
  }
  return errors;
}

export type RoundInput = {
  ranks: Record<string, number | null | undefined>;
  impacts: Pick<RoundImpact, "typeId" | "points" | "gainerId" | "loserId">[];
};

/** Kiểm tra một ván. Trả về danh sách lỗi (rỗng = hợp lệ). */
export function validateRound(players: Player[], input: RoundInput): string[] {
  const errors: string[] = [];
  const n = players.length;
  const ids = new Set(players.map((p) => p.id));
  const used = new Map<number, number>();
  let missingPlayer = false;
  let outOfRange = false;

  for (const p of players) {
    const r = input.ranks[p.id];
    if (r == null) {
      missingPlayer = true;
      continue;
    }
    if (!Number.isInteger(r) || r < 1 || r > n) {
      outOfRange = true;
      continue;
    }
    used.set(r, (used.get(r) ?? 0) + 1);
  }
  if ([...used.values()].some((c) => c > 1)) errors.push("Trùng hạng");
  if (outOfRange) errors.push(`Hạng phải từ 1 đến ${n}`);
  if (missingPlayer) errors.push("Thiếu hạng: còn người chưa có hạng");
  else {
    const missing: number[] = [];
    for (let r = 1; r <= n; r++) if (!used.has(r)) missing.push(r);
    if (missing.length && !errors.includes("Trùng hạng")) errors.push(`Thiếu hạng ${missing.join(", ")}`);
  }

  input.impacts.forEach((imp, i) => {
    const label = `Tác động ${i + 1}`;
    if (!imp.typeId) errors.push(`${label}: chưa chọn loại`);
    if (!imp.gainerId || !imp.loserId) errors.push(`${label}: thiếu người`);
    else if (imp.gainerId === imp.loserId) errors.push(`${label}: người được cộng và người bị trừ phải khác nhau`);
    else if (!ids.has(imp.gainerId) || !ids.has(imp.loserId)) errors.push(`${label}: người chơi không hợp lệ`);
    if (!Number.isFinite(imp.points) || imp.points <= 0) errors.push(`${label}: điểm phải là số dương`);
  });

  return errors;
}

/** Điểm từng người trong một ván = điểm theo hạng + (được cộng − bị trừ) từ tác động. */
export function computeRoundScores(
  players: Player[],
  round: Pick<Round, "ranks" | "rankPoints" | "impacts">,
): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    const r = round.ranks[p.id];
    scores[p.id] = r ? round.rankPoints[r - 1] ?? 0 : 0;
  }
  for (const imp of round.impacts) {
    if (!imp.gainerId || !imp.loserId || imp.gainerId === imp.loserId) continue;
    if (imp.gainerId in scores) scores[imp.gainerId] += imp.points;
    if (imp.loserId in scores) scores[imp.loserId] -= imp.points;
  }
  return scores;
}

export function computeTotals(players: Player[], rounds: Round[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const p of players) totals[p.id] = 0;
  for (const round of rounds) {
    const s = computeRoundScores(players, round);
    for (const p of players) totals[p.id] += s[p.id];
  }
  return totals;
}

export type Standing = { player: Player; total: number; rank: number | null };

/** Xếp hạng chung theo tổng điểm giảm dần, bằng điểm thì cùng hạng (1, 1, 3). */
export function computeStandings(players: Player[], rounds: Round[]): Standing[] {
  const totals = computeTotals(players, rounds);
  const sorted = [...players].sort((a, b) => totals[b.id] - totals[a.id]);
  const hasRounds = rounds.length > 0;
  return sorted.map((player) => ({
    player,
    total: totals[player.id],
    rank: hasRounds ? 1 + players.filter((q) => totals[q.id] > totals[player.id]).length : null,
  }));
}

export function formatPoints(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return "0";
}
