import { describe, expect, it } from "vitest";
import {
  LIXI_CARDS,
  RARITY_META,
  addTreasure,
  drawCard,
  nextTurn,
  penaltyOptions,
  stealTreasure,
  swapTreasures,
  treasuresOf,
  spendTreasure,
} from "./lixi";

describe("bộ thẻ lì xì", () => {
  it("khoảng 30 thẻ, đủ 4 loại, id không trùng", () => {
    expect(LIXI_CARDS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(LIXI_CARDS.map((c) => c.id)).size).toBe(LIXI_CARDS.length);
    for (const t of ["thuong", "phat", "thuThach", "dacBiet"]) expect(LIXI_CARDS.some((c) => c.type === t)).toBe(true);
  });
  it("thử thách nào cũng có đồng hồ và hình phạt khi không đạt", () => {
    for (const c of LIXI_CARDS.filter((c) => c.type === "thuThach")) {
      expect(c.seconds).toBeGreaterThan(0);
      expect(c.failText).toBeTruthy();
    }
  });
  it("có bảo vật Kim bài, Bùa nhân đôi, Chuyển hoạ", () => {
    const kinds = LIXI_CARDS.filter((c) => c.effect === "treasure").map((c) => c.treasure);
    expect(kinds.sort()).toEqual(["chuyenHoa", "kimBai", "nhanDoi"]);
  });
});

describe("drawCard", () => {
  it("bốc theo trọng số độ hiếm", () => {
    expect(drawCard(LIXI_CARDS, () => 0).id).toBe(LIXI_CARDS[0].id);
    expect(drawCard(LIXI_CARDS, () => 0.999999).id).toBe(LIXI_CARDS[LIXI_CARDS.length - 1].id);
  });
  it("thẻ cực hiếm ra ít hơn thẻ thường", () => {
    let seed = 42;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const counts = { thuong: 0, hiem: 0, cucHiem: 0 };
    for (let i = 0; i < 20000; i++) counts[drawCard(LIXI_CARDS, rng).rarity]++;
    const perCard = (r: keyof typeof counts) => counts[r] / LIXI_CARDS.filter((c) => c.rarity === r).length;
    expect(perCard("cucHiem")).toBeLessThan(perCard("hiem"));
    expect(perCard("hiem")).toBeLessThan(perCard("thuong"));
    expect(RARITY_META.cucHiem.weight).toBeLessThan(RARITY_META.thuong.weight);
  });
});

describe("bảo vật", () => {
  it("thêm, dùng, hết thì không dùng được", () => {
    let t = addTreasure({}, "a", "kimBai");
    expect(penaltyOptions(treasuresOf(t, "a"))).toEqual(["kimBai"]);
    t = spendTreasure(t, "a", "kimBai");
    expect(treasuresOf(t, "a").kimBai).toBe(0);
    expect(() => spendTreasure(t, "a", "kimBai")).toThrow();
  });
  it("Bùa nhân đôi không dùng khi bị phạt", () => {
    const t = addTreasure({}, "a", "nhanDoi");
    expect(penaltyOptions(treasuresOf(t, "a"))).toEqual([]);
  });
  it("đổi vận: hoán đổi toàn bộ bảo vật", () => {
    let t = addTreasure({}, "a", "kimBai", 2);
    t = addTreasure(t, "b", "chuyenHoa");
    t = swapTreasures(t, "a", "b");
    expect(treasuresOf(t, "a")).toEqual({ kimBai: 0, nhanDoi: 0, chuyenHoa: 1 });
    expect(treasuresOf(t, "b")).toEqual({ kimBai: 2, nhanDoi: 0, chuyenHoa: 0 });
  });
  it("cướp lộc: lấy một bảo vật, người kia không có gì thì thôi", () => {
    const t = addTreasure({}, "b", "nhanDoi");
    const r = stealTreasure(t, "b", "a", () => 0);
    expect(r.kind).toBe("nhanDoi");
    expect(treasuresOf(r.treasures, "a").nhanDoi).toBe(1);
    expect(treasuresOf(r.treasures, "b").nhanDoi).toBe(0);
    expect(stealTreasure({}, "b", "a").kind).toBeNull();
  });
});

describe("nextTurn", () => {
  it("vòng theo chiều thuận và đảo chiều", () => {
    expect(nextTurn(3, 1, 4)).toBe(0);
    expect(nextTurn(0, -1, 4)).toBe(3);
    expect(nextTurn(0, 1, 0)).toBe(0);
  });
});

import { resolveCard, ChoiceError, CARD_BY_ID as BY_ID } from "./lixi";

describe("resolveCard", () => {
  const names = { a: "An", b: "Bình", c: "Chi" };
  const card = (id: string) => BY_ID.get(id)!;

  it("thẻ phạt: dùng Kim bài thì mất Kim bài", () => {
    const t = addTreasure({}, "a", "kimBai");
    const r = resolveCard(card("p2"), "a", t, { useTreasure: "kimBai" }, names);
    expect(treasuresOf(r.treasures, "a").kimBai).toBe(0);
    expect(r.ops).toEqual([{ op: "use", playerId: "a", kind: "kimBai" }]);
  });
  it("không có bảo vật mà đòi dùng thì bị chặn", () => {
    expect(() => resolveCard(card("p2"), "a", {}, { useTreasure: "kimBai" }, names)).toThrow(ChoiceError);
  });
  it("Chuyển hoạ phải chọn người khác mình", () => {
    const t = addTreasure({}, "a", "chuyenHoa");
    expect(() => resolveCard(card("p2"), "a", t, { useTreasure: "chuyenHoa", target: "a" }, names)).toThrow(ChoiceError);
    expect(resolveCard(card("p2"), "a", t, { useTreasure: "chuyenHoa", target: "b" }, names).note).toContain("Bình");
  });
  it("Bùa nhân đôi chỉ dùng khi được thưởng", () => {
    const t = addTreasure({}, "a", "nhanDoi");
    expect(() => resolveCard(card("p2"), "a", t, { useTreasure: "nhanDoi" }, names)).toThrow(ChoiceError);
    expect(resolveCard(card("t3"), "a", t, { useTreasure: "nhanDoi" }, names).note).toContain("×2");
  });
  it("thử thách phải chấm; không đạt thì tính là bị phạt", () => {
    expect(() => resolveCard(card("c1"), "a", {}, {}, names)).toThrow(ChoiceError);
    expect(resolveCard(card("c1"), "a", {}, { challenge: "pass" }, names).note).toBe("Thử thách: đạt");
    const t = addTreasure({}, "a", "kimBai");
    expect(resolveCard(card("c1"), "a", t, { challenge: "fail", useTreasure: "kimBai" }, names).note).toContain("Kim bài");
  });
  it("thẻ đặc biệt: nhận bảo vật, cướp lộc, quay thêm, đảo chiều", () => {
    expect(resolveCard(card("s1"), "a", {}, {}, names).ops).toEqual([{ op: "add", playerId: "a", kind: "kimBai" }]);
    expect(resolveCard(card("s8"), "a", {}, {}, names).ops).toHaveLength(3);
    const t = addTreasure({}, "b", "nhanDoi");
    expect(() => resolveCard(card("s5"), "a", t, { target: "c" }, names)).toThrow(ChoiceError);
    const steal = resolveCard(card("s5"), "a", t, { target: "b" }, names, () => 0);
    expect(steal.ops).toEqual([{ op: "move", from: "b", to: "a", kind: "nhanDoi" }]);
    expect(resolveCard(card("s6"), "a", {}, {}, names).extraTurn).toBe(true);
    expect(resolveCard(card("s7"), "a", {}, {}, names).reverse).toBe(true);
  });
});
