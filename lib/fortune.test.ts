import { describe, expect, it } from "vitest";
import { FORTUNE_RANKS } from "./fortune-types";
import { FORTUNES } from "./fortunes-data";
import { TROI_CHO, fortunePool, findFortune, pickFortune, rerollFortune, stickNumber } from "./fortune";

const syllables = (s: string) => s.replace(/[.,!?;:“”"…–-]/g, " ").trim().split(/\s+/).filter(Boolean).length;

describe("bộ quẻ", () => {
  it("ít nhất 60 quẻ, id và tên không trùng", () => {
    expect(FORTUNES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(FORTUNES.map((f) => f.id)).size).toBe(FORTUNES.length);
    expect(new Set(FORTUNES.map((f) => f.title)).size).toBe(FORTUNES.length);
  });
  it("mỗi quẻ đủ thông tin, câu thơ lục bát 6–8 chữ, không có quẻ xấu", () => {
    for (const f of [...FORTUNES, TROI_CHO]) {
      expect(FORTUNE_RANKS).toContain(f.rank);
      expect(syllables(f.verse[0])).toBe(6);
      expect(syllables(f.verse[1])).toBe(8);
      expect(f.meaning && f.luckyColor && f.luckyFood && f.taboo).toBeTruthy();
      for (const v of [f.money, f.love, f.work]) {
        expect(v.text).toBeTruthy();
        expect(v.stars).toBeGreaterThanOrEqual(3);
        expect(v.stars).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe("bốc quẻ", () => {
  const custom = { ...FORTUNES[0], id: "c-1", title: "Quẻ nội bộ" };
  it("quẻ nội bộ được trộn vào khi bật", () => {
    expect(fortunePool([custom], true)).toContain(custom);
    expect(fortunePool([custom], false)).not.toContain(custom);
    expect(findFortune("c-1", [custom])).toBe(custom);
    expect(stickNumber(custom, [custom])).toBe("NB1");
    expect(stickNumber(FORTUNES[4], [])).toBe("5");
  });
  it("xin lại: có khi ra quẻ Trời đã cho mà còn chê, còn lại thì ra quẻ khác", () => {
    expect(rerollFortune(FORTUNES, "q01", () => 0)).toBe(TROI_CHO);
    let i = 0;
    const seq = [0.99, 0];
    const f = rerollFortune(FORTUNES, "q01", () => seq[i++ % 2]);
    expect(f.id).not.toBe("q01");
    expect(f.id).not.toBe(TROI_CHO.id);
  });
  it("pickFortune tránh quẻ đã có nếu còn quẻ khác", () => {
    const pool = FORTUNES.slice(0, 2);
    expect(pickFortune(pool, () => 0, [pool[0].id]).id).toBe(pool[1].id);
    expect(pickFortune(pool.slice(0, 1), () => 0, [pool[0].id]).id).toBe(pool[0].id);
  });
});
