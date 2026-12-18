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
  it("đọc được dữ liệu version 1 và version 2 cũ (có trường guide thừa)", () => {
    const players = [{ id: "a", name: "An", color: "#000" }, { id: "b", name: "Bình", color: "#111" }];
    const v1 = migrate({ version: 1, gameName: "ABC", players, rounds: [] });
    expect(v1.version).toBe(CURRENT_VERSION);
    expect(v1.players.map((p) => p.name)).toEqual(["An", "Bình"]);
    const v2 = migrate({ version: 2, gameName: "ABC", guide: "abc", players, rounds: [] });
    expect(v2.players).toHaveLength(2);
    expect("guide" in v2).toBe(false);
  });
  it("nâng cấp version 2 lên 3: thêm dữ liệu lì xì và xin quẻ", () => {
    const s = migrate({ version: 2, gameName: "ABC", players: [], rounds: [] });
    expect(s.version).toBe(3);
    expect(s.lixi.treasures).toEqual({});
    expect(s.fortune.draws).toEqual([]);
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
