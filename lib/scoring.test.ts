import { describe, expect, it } from "vitest";
import {
  computeRoundScores,
  computeStandings,
  computeTotals,
  defaultRankPoints,
  sum,
  validatePlayerNames,
  validateRankPoints,
  validateRound,
} from "./scoring";
import type { Player, Round, RoundImpact } from "./types";

const mk = (...names: string[]): Player[] => names.map((name, i) => ({ id: `p${i}`, name, color: "#000" }));

function impact(points: number, gainerId: string | null, loserId: string | null, typeId: string | null = "A"): RoundImpact {
  return { id: Math.random().toString(), typeId, name: "Tác động A", points, gainerId, loserId };
}

function round(ranks: Record<string, number>, rankPoints: number[], impacts: RoundImpact[] = []): Round {
  return { id: "r", createdAt: 0, ranks, rankPoints, impacts };
}

describe("defaultRankPoints", () => {
  it("4 người: +10, +5, −5, −10", () => {
    expect(defaultRankPoints(4)).toEqual([10, 5, -5, -10]);
  });
  it("8 người: +20, +15, +10, +5, −5, −10, −15, −20", () => {
    expect(defaultRankPoints(8)).toEqual([20, 15, 10, 5, -5, -10, -15, -20]);
  });
  it("N lẻ thì hạng giữa được 0", () => {
    expect(defaultRankPoints(5)).toEqual([10, 5, 0, -5, -10]);
    expect(defaultRankPoints(3)).toEqual([5, 0, -5]);
  });
  it("tổng luôn bằng 0 với 2..10 người", () => {
    for (let n = 2; n <= 10; n++) {
      expect(sum(defaultRankPoints(n))).toBe(0);
      expect(validateRankPoints(defaultRankPoints(n), n)).toEqual([]);
    }
  });
  it("bảng sửa tay có tổng khác 0 bị chặn", () => {
    expect(validateRankPoints([10, 5, -5, -5], 4).length).toBeGreaterThan(0);
  });
});

describe("4 người, không tác động", () => {
  const players = mk("Tín", "Trung", "An", "Bình");
  const pts = defaultRankPoints(4);

  it("tổng mỗi ván bằng 0", () => {
    const perms = [
      { p0: 1, p1: 2, p2: 3, p3: 4 },
      { p0: 4, p1: 3, p2: 2, p3: 1 },
      { p0: 2, p1: 4, p2: 1, p3: 3 },
    ];
    for (const ranks of perms) {
      const s = computeRoundScores(players, round(ranks, pts));
      expect(sum(Object.values(s))).toBe(0);
    }
  });

  it("cộng dồn và xếp hạng chung, bằng điểm cùng hạng (1, 1, 3)", () => {
    const rounds = [round({ p0: 1, p1: 2, p2: 3, p3: 4 }, pts), round({ p0: 2, p1: 1, p2: 4, p3: 3 }, pts)];
    const totals = computeTotals(players, rounds);
    expect(totals).toEqual({ p0: 15, p1: 15, p2: -15, p3: -15 });
    const st = computeStandings(players, rounds);
    expect(st.map((s) => s.rank)).toEqual([1, 1, 3, 3]);
  });

  it("chưa có ván thì hạng để trống", () => {
    expect(computeStandings(players, []).every((s) => s.rank === null)).toBe(true);
  });
});

describe("tác động", () => {
  const players = mk("Tín", "Trung", "An", "Bình");
  const pts = defaultRankPoints(4);
  // Tín hạng 4 (−10), Trung hạng 1 (+10)
  const ranks = { p0: 4, p1: 1, p2: 2, p3: 3 };

  it("Tác động A (5 điểm): Tín được cộng, Trung bị trừ → Tín −5, Trung +5", () => {
    const s = computeRoundScores(players, round(ranks, pts, [impact(5, "p0", "p1")]));
    expect(s.p0).toBe(-5);
    expect(s.p1).toBe(5);
    expect(sum(Object.values(s))).toBe(0);
  });

  it("một ván có thể tác động nhiều lần", () => {
    const s = computeRoundScores(
      players,
      round(ranks, pts, [impact(5, "p0", "p1"), impact(5, "p0", "p1"), impact(10, "p2", "p0")]),
    );
    expect(s.p0).toBe(-10 + 5 + 5 - 10);
    expect(s.p1).toBe(10 - 5 - 5);
    expect(s.p2).toBe(5 + 10);
    expect(sum(Object.values(s))).toBe(0);
  });
});

describe("validateRound", () => {
  const players = mk("Tín", "Trung", "An", "Bình");

  it("ván hợp lệ không có lỗi", () => {
    expect(validateRound(players, { ranks: { p0: 1, p1: 2, p2: 3, p3: 4 }, impacts: [] })).toEqual([]);
  });
  it("trùng hạng bị chặn", () => {
    expect(validateRound(players, { ranks: { p0: 1, p1: 1, p2: 3, p3: 4 }, impacts: [] })).toContain("Trùng hạng");
  });
  it("thiếu hạng bị chặn", () => {
    const e = validateRound(players, { ranks: { p0: 1, p1: 2, p2: 3 }, impacts: [] });
    expect(e.some((x) => x.startsWith("Thiếu hạng"))).toBe(true);
  });
  it("hạng ngoài khoảng bị chặn", () => {
    expect(validateRound(players, { ranks: { p0: 1, p1: 2, p2: 3, p3: 5 }, impacts: [] }).length).toBeGreaterThan(0);
  });
  it("tác động cùng một người bị chặn", () => {
    const e = validateRound(players, { ranks: { p0: 1, p1: 2, p2: 3, p3: 4 }, impacts: [impact(5, "p0", "p0")] });
    expect(e.length).toBeGreaterThan(0);
  });
  it("tác động thiếu người bị chặn", () => {
    const e = validateRound(players, { ranks: { p0: 1, p1: 2, p2: 3, p3: 4 }, impacts: [impact(5, "p0", null)] });
    expect(e).toContain("Tác động 1: thiếu người");
  });
  it("tác động chưa chọn loại bị chặn", () => {
    const e = validateRound(players, { ranks: { p0: 1, p1: 2, p2: 3, p3: 4 }, impacts: [impact(5, "p0", "p1", null)] });
    expect(e).toContain("Tác động 1: chưa chọn loại");
  });
});

describe("validatePlayerNames", () => {
  it("chặn tên rỗng, trùng tên, số người sai", () => {
    expect(validatePlayerNames(["A", " "]).length).toBeGreaterThan(0);
    expect(validatePlayerNames(["An", "an "]).length).toBeGreaterThan(0);
    expect(validatePlayerNames(["A"]).length).toBeGreaterThan(0);
    expect(validatePlayerNames(Array.from({ length: 11 }, (_, i) => `P${i}`)).length).toBeGreaterThan(0);
    expect(validatePlayerNames(["An", "Bình"])).toEqual([]);
  });
});
