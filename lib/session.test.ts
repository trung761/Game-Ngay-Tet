import { describe, expect, it } from "vitest";
import { buildRulesText } from "./session";
import { initialState } from "./storage";

describe("buildRulesText", () => {
  it("gồm điểm theo hạng và tác động", () => {
    const s = {
      ...initialState(),
      players: [
        { id: "a", name: "An", color: "#000" },
        { id: "b", name: "Bình", color: "#111" },
      ],
      rankPoints: [5, -5],
    };
    const t = buildRulesText(s);
    expect(t).toContain("Hạng 1: +5");
    expect(t).toContain("Hạng 2: −5");
    expect(t).toContain("Tác động A: 5 điểm");
  });
});
