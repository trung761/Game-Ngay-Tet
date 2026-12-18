import { describe, expect, it } from "vitest";
import { buildRulesText } from "./session";
import { initialState } from "./storage";

describe("buildRulesText", () => {
  it("gồm điểm theo hạng, tác động và hướng dẫn", () => {
    const s = {
      ...initialState(),
      players: [
        { id: "a", name: "An", color: "#000" },
        { id: "b", name: "Bình", color: "#111" },
      ],
      rankPoints: [5, -5],
      guide: "Người thua chia bài ván sau.",
    };
    const t = buildRulesText(s);
    expect(t).toContain("Hạng 1: +5");
    expect(t).toContain("Hạng 2: −5");
    expect(t).toContain("Tác động A: 5 điểm");
    expect(t).toContain("Người thua chia bài ván sau.");
  });
  it("không có hướng dẫn thì bỏ phần đó", () => {
    expect(buildRulesText(initialState())).not.toContain("Hướng dẫn:");
  });
});
