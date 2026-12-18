import { describe, expect, it } from "vitest";
import { CURRENT_VERSION, initialState, migrate } from "./storage";

describe("migrate", () => {
  it("đọc được dữ liệu không có version (bản cũ)", () => {
    const s = migrate({ gameName: "XYZ", players: [{ id: "a", name: "An" }, { id: "b", name: "Bình" }] });
    expect(s.version).toBe(CURRENT_VERSION);
    expect(s.gameName).toBe("XYZ");
    expect(s.players).toHaveLength(2);
    expect(s.players[0].color).toBeTruthy();
    expect(s.rankPoints).toEqual([5, -5]);
    expect(s.rounds).toEqual([]);
  });
  it("nâng cấp dữ liệu version 1 lên version 2 (thêm hướng dẫn)", () => {
    const v1 = { version: 1, gameName: "ABC", players: [{ id: "a", name: "An", color: "#000" }, { id: "b", name: "Bình", color: "#111" }], rounds: [] };
    const s = migrate(v1);
    expect(s.version).toBe(2);
    expect(s.guide).toBe("");
    expect(s.players.map((p) => p.name)).toEqual(["An", "Bình"]);
  });
  it("giữ hướng dẫn khi đọc lại", () => {
    expect(migrate({ ...initialState(), guide: "Ai về nhất chia bài" }).guide).toBe("Ai về nhất chia bài");
  });
  it("giữ nguyên dữ liệu version hiện tại", () => {
    const s = initialState();
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it("từ chối dữ liệu hỏng hoặc từ bản mới hơn", () => {
    expect(() => migrate("abc")).toThrow();
    expect(() => migrate({ version: CURRENT_VERSION + 1 })).toThrow();
  });
});
