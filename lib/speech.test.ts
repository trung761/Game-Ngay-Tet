import { describe, expect, it } from "vitest";
import { FORTUNES } from "./fortunes-data";
import { speechParts } from "./speech";

describe("đọc to", () => {
  it("chia quẻ thành nhiều đoạn ngắn, đọc đủ nội dung, có nghỉ giữa các đoạn", () => {
    const f = FORTUNES[0];
    const parts = speechParts(f, "A");
    expect(parts.length).toBeGreaterThanOrEqual(8);
    const all = parts.map((p) => p.text).join(" ");
    for (const t of [f.title, f.verse[0], f.verse[1], f.meaning, f.money.text, f.love.text, f.work.text, f.taboo]) expect(all).toContain(t);
    expect(parts.every((p) => p.text.length < 300)).toBe(true);
    expect(parts.slice(0, -1).every((p) => (p.pauseAfter ?? 0) > 0)).toBe(true);
  });
});
