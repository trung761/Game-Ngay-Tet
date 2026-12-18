import { describe, expect, it } from "vitest";
import { FORTUNE_RANKS, type Fortune } from "./fortune-types";

// Kiểm tra từng nhóm quẻ thêm (nạp riêng từng file để lỗi nhóm này không chặn nhóm khác).
const syllables = (s: string) => s.replace(/[.,!?;:“”"…–-]/g, " ").trim().split(/\s+/).filter(Boolean).length;
const LABELS = ["Gia đạo", "Sức khoẻ", "Học hành", "Xuất hành", "Nhà cửa", "Con cái", "Cầu tài", "Giấy tờ", "Bạn bè", "Tìm đồ"];

const groups: [string, string, () => Promise<Fortune[]>, number, number, Record<string, number>][] = [
  ["nhóm A", "q", async () => (await import("./fortunes-extra-a")).FORTUNES_A, 61, 80, { "Thượng thượng cát": 5, "Đại cát": 10, "Thượng cát": 5 }],
  ["nhóm B", "q", async () => (await import("./fortunes-extra-b")).FORTUNES_B, 81, 100, { "Thượng cát": 10, "Trung cát": 10 }],
  ["nhóm C", "q", async () => (await import("./fortunes-extra-c")).FORTUNES_C, 101, 120, { "Trung cát": 5, "Tiểu cát": 15 }],
];

describe("quẻ thêm", () => {
  for (const [name, , load, from, to, ranks] of groups) {
    it(`${name}: q${from}–q${to}, đủ thông tin, lục bát 6–8`, async () => {
      const list = await load();
      expect(list.map((f) => f.id)).toEqual(Array.from({ length: to - from + 1 }, (_, i) => `q${from + i}`));
      const count: Record<string, number> = {};
      for (const f of list) {
        const where = `${f.id} “${f.title}”`;
        count[f.rank] = (count[f.rank] ?? 0) + 1;
        expect(FORTUNE_RANKS, where).toContain(f.rank);
        expect(syllables(f.verse[0]), `${where} câu 6: ${f.verse[0]}`).toBe(6);
        expect(syllables(f.verse[1]), `${where} câu 8: ${f.verse[1]}`).toBe(8);
        expect(f.title.length, where).toBeLessThanOrEqual(30);
        expect(f.meaning && f.luckyColor && f.luckyFood && f.taboo && f.story && f.wish, where).toBeTruthy();
        for (const v of [f.money, f.love, f.work]) expect(v.stars >= 3 && v.stars <= 5 && !!v.text, where).toBe(true);
        expect(f.extra?.length, where).toBe(3);
        for (const e of f.extra ?? []) {
          expect(LABELS, `${where} nhãn ${e.label}`).toContain(e.label);
          expect(e.text.length, where).toBeGreaterThan(5);
        }
        expect(Number.isInteger(f.luckyNumber) && f.luckyNumber >= 0 && f.luckyNumber <= 99, where).toBe(true);
      }
      expect(count).toEqual(ranks);
    });
  }
});
