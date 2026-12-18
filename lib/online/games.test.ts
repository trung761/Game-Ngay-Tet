import { describe, expect, it } from "vitest";
import { ActionError, type Ctx, type Outcome, type PlayerRow, type RoomRow, type Row, claimHost, hostSuccessor, joinRoom, removePlayer } from "./engine";
import { GAMES } from "./games";
import { SPIN_DURATION_MS, SPIN_LEAD_MS } from "./games/wheel";
import { CARD_BY_ID, drawCard, LIXI_CARDS } from "../lixi";
import type { Mode, WheelView, FortuneView, ScoreView } from "./types";

// ---------------- Phòng giả trong bộ nhớ ----------------

type Sim = { room: RoomRow; players: PlayerRow[]; rows: Record<string, Row[]>; now: number; seq: number };

function newSim(mode: Mode, names: string[], options: unknown = {}): Sim {
  const rules = GAMES[mode];
  const { settings, state } = rules.create(rules.createSchema.parse(options), "u0");
  const sim: Sim = {
    room: { id: "r1", code: "TET27", host_id: "u0", mode, settings, state, version: 0, expires_at: "2999-01-01T00:00:00Z" },
    players: [],
    rows: {},
    now: 1_000_000,
    seq: 0,
  };
  names.forEach((n, i) => run(sim, `u${i}`, (ctx) => joinRoom(ctx, n)));
  return sim;
}

function ctxOf(sim: Sim, userId: string, rng: () => number = () => 0.5): Ctx {
  return {
    room: structuredClone(sim.room),
    me: sim.players.find((p) => p.user_id === userId) ?? null,
    userId,
    players: [...sim.players].sort((a, b) => a.seat - b.seat),
    rows: structuredClone(sim.rows),
    now: sim.now,
    rng,
    uuid: () => `id${++sim.seq}`,
  };
}

const matches = (row: Row, m: Row = {}) => Object.entries(m).every(([k, v]) => row[k] === v);

function applyOutcome(sim: Sim, out: Outcome) {
  sim.room.version++;
  if (out.state) sim.room.state = out.state;
  if (out.settings) sim.room.settings = out.settings;
  if (out.hostId) sim.room.host_id = out.hostId;
  for (const w of out.writes) {
    const list = w.table === "room_players" ? (sim.players as Row[]) : (sim.rows[w.table] ??= []);
    if (w.op === "insert") {
      if (w.table === "fortunes" && list.some((r) => r.player_id === w.values!.player_id && Boolean(r.is_redraw) === Boolean(w.values!.is_redraw))) {
        throw new Error("23505");
      }
      list.push({ ...w.values });
    } else if (w.op === "update") list.filter((r) => matches(r, w.match)).forEach((r) => Object.assign(r, w.values));
    else if (w.op === "delete") {
      const keep = list.filter((r) => !matches(r, w.match));
      list.length = 0;
      list.push(...keep);
    }
  }
}

function run(sim: Sim, userId: string, fn: (ctx: Ctx) => Outcome, rng?: () => number) {
  const out = fn(ctxOf(sim, userId, rng));
  applyOutcome(sim, out);
  return out;
}

function act(sim: Sim, userId: string, type: string, input: unknown = {}, rng?: () => number) {
  const def = GAMES[sim.room.mode].actions[type];
  return run(sim, userId, (ctx) => def.run(ctx, def.schema.parse(input)), rng);
}

const view = <V>(sim: Sim, userId = "u0") => GAMES[sim.room.mode].view(ctxOf(sim, userId)) as V;

const expectError = (fn: () => unknown, status: number, text?: string) => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ActionError);
    expect((e as ActionError).status).toBe(status);
    if (text) expect((e as ActionError).message).toContain(text);
    return;
  }
  throw new Error("Không có lỗi");
};

/** rng cho ra đúng thẻ cardId: lần gọi đầu chọn thẻ, các lần sau trả 0.3. */
function rngFor(cardId: string): () => number {
  for (let i = 0; i < 4000; i++) {
    const x = i / 4000;
    if (drawCard(LIXI_CARDS, () => x).id === cardId) {
      let n = 0;
      return () => (n++ === 0 ? x : 0.3);
    }
  }
  throw new Error("Không tìm được rng cho " + cardId);
}

// ---------------- Phòng chung ----------------

describe("phòng chung", () => {
  it("vào phòng: tên trùng bị chặn, tối đa 10 người, màu khác nhau", () => {
    const sim = newSim("score", ["A", "B"]);
    expectError(() => joinRoom(ctxOf(sim, "x"), "a"), 409, "Tên");
    for (let i = 2; i < 10; i++) run(sim, `u${i}`, (ctx) => joinRoom(ctx, `P${i}`));
    expectError(() => joinRoom(ctxOf(sim, "u10"), "Z"), 409, "10");
    expect(new Set(sim.players.map((p) => p.color)).size).toBe(10);
  });

  it("chủ phòng rời: chuyển cho người kế tiếp; người cuối rời thì xoá phòng", () => {
    const sim = newSim("score", ["A", "B"]);
    const out = removePlayer(ctxOf(sim, "u0"), GAMES.score, "u0", "leave");
    expect(out.hostId).toBe("u1");
    applyOutcome(sim, out);
    expect(sim.room.state.former.u0.name).toBe("A");
    expect(removePlayer(ctxOf(sim, "u1"), GAMES.score, "u1", "leave").deleteRoom).toBe(true);
  });

  it("nhận làm chủ phòng: chỉ khi chủ phòng mất kết nối quá 60 giây, và đúng người kế tiếp", () => {
    const sim = newSim("score", ["A", "B", "C"]);
    expectError(() => claimHost(ctxOf(sim, "u1")), 409);
    sim.now += 61_000;
    sim.players.find((p) => p.user_id === "u1")!.last_seen_at = new Date(sim.now).toISOString();
    sim.players.find((p) => p.user_id === "u2")!.last_seen_at = new Date(sim.now).toISOString();
    expect(hostSuccessor(ctxOf(sim, "u1"))).toBe("u1");
    expectError(() => claimHost(ctxOf(sim, "u2")), 409);
    expect(claimHost(ctxOf(sim, "u1")).hostId).toBe("u1");
  });
});

// ---------------- Tính điểm ----------------

describe("tính điểm online", () => {
  const impactTypes = [{ id: "t1", name: "Tác động X", points: 3 }];

  it("chỉ chủ phòng nhập ván, trừ khi bật “Ai cũng được nhập”", () => {
    const sim = newSim("score", ["A", "B", "C", "D"], { gameName: "Bài", rankPoints: null, impactTypes });
    const ranks = { u0: 1, u1: 2, u2: 3, u3: 4 };
    expectError(() => act(sim, "u1", "addRound", { ranks, impacts: [] }), 403);
    act(sim, "u0", "updateSettings", { anyoneCanEdit: true });
    act(sim, "u1", "addRound", { ranks, impacts: [] });
    expect(view<ScoreView>(sim).rounds).toHaveLength(1);
  });

  it("kiểm tra ván trên server: trùng hạng, thiếu hạng, tác động sai", () => {
    const sim = newSim("score", ["A", "B", "C"], { impactTypes });
    expectError(() => act(sim, "u0", "addRound", { ranks: { u0: 1, u1: 1, u2: 3 }, impacts: [] }), 400, "Trùng hạng");
    expectError(() => act(sim, "u0", "addRound", { ranks: { u0: 1, u1: 2 }, impacts: [] }), 400, "Thiếu");
    expectError(
      () => act(sim, "u0", "addRound", { ranks: { u0: 1, u1: 2, u2: 3 }, impacts: [{ id: "i", typeId: "nope", gainerId: "u0", loserId: "u1" }] }),
      400,
    );
  });

  it("điểm tác động lấy theo luật trên server, không theo máy gửi", () => {
    const sim = newSim("score", ["A", "B", "C", "D"], { impactTypes });
    act(sim, "u0", "addRound", {
      ranks: { u0: 1, u1: 2, u2: 3, u3: 4 },
      impacts: [{ id: "i", typeId: "t1", gainerId: "u3", loserId: "u0", points: 999 }],
    });
    const r = view<ScoreView>(sim).rounds[0];
    expect(r.impacts[0].points).toBe(3);
    expect(r.rankPoints).toEqual([10, 5, -5, -10]);
  });

  it("hai người cùng sửa một ván: người lưu sau bị báo", () => {
    const sim = newSim("score", ["A", "B"], { impactTypes });
    act(sim, "u0", "addRound", { ranks: { u0: 1, u1: 2 }, impacts: [] });
    const r = view<ScoreView>(sim).rounds[0];
    sim.now += 1000;
    act(sim, "u0", "updateRound", { id: r.id, baseUpdatedAt: r.updatedAt, ranks: { u0: 2, u1: 1 }, impacts: [] });
    expectError(() => act(sim, "u0", "updateRound", { id: r.id, baseUpdatedAt: r.updatedAt, ranks: { u0: 1, u1: 2 }, impacts: [] }), 409, "tải lại");
  });

  it("bảng điểm tự đặt phải đúng số người và tổng bằng 0", () => {
    const sim = newSim("score", ["A", "B", "C"]);
    expectError(() => act(sim, "u0", "updateSettings", { rankPoints: [5, 0, -4] }), 400);
    act(sim, "u0", "updateSettings", { rankPoints: [7, 0, -7] });
    expect(view<ScoreView>(sim).rankPoints).toEqual([7, 0, -7]);
    run(sim, "u3", (ctx) => joinRoom(ctx, "D"));
    // Thêm người: bảng tự đặt không còn khớp, quay về mặc định cho 4 người.
    expect(view<ScoreView>(sim).rankPoints).toEqual([10, 5, -5, -10]);
  });
});

// ---------------- Vòng quay ----------------

describe("vòng quay online", () => {
  function spinAndOpen(sim: Sim, userId: string, cardId: string) {
    const out = act(sim, userId, "spin", {}, rngFor(cardId));
    const spinId = (out.reply as { spinId: string }).spinId;
    sim.now += SPIN_LEAD_MS + SPIN_DURATION_MS;
    act(sim, userId, "open", { spinId });
    return spinId;
  }

  it("chỉ người tới lượt được quay; trước khi xé bao không ai thấy thẻ", () => {
    const sim = newSim("wheel", ["A", "B", "C"]);
    expectError(() => act(sim, "u1", "spin"), 403, "lượt");
    const out = act(sim, "u0", "spin", {}, rngFor("s8"));
    const v = view<WheelView>(sim, "u1");
    expect(v.active?.status).toBe("spinning");
    expect(v.active?.cardId).toBeNull();
    expect(JSON.stringify(v)).not.toContain("s8");
    const spinId = (out.reply as { spinId: string }).spinId;
    expectError(() => act(sim, "u0", "open", { spinId }), 409, "chưa dừng");
    expectError(() => act(sim, "u1", "open", { spinId }), 403);
    sim.now += SPIN_LEAD_MS + SPIN_DURATION_MS;
    act(sim, "u0", "open", { spinId });
    expect(view<WheelView>(sim, "u1").active?.cardId).toBe("s8");
    expect(sim.rows.wheel_secrets).toHaveLength(0);
  });

  it("nhận bảo vật, dùng Chuyển hoạ, rồi chủ phòng hoàn tác trả lại đúng như cũ", () => {
    const sim = newSim("wheel", ["A", "B", "C"]);
    let id = spinAndOpen(sim, "u0", "s8");
    act(sim, "u0", "resolve", { spinId: id, choice: {} });
    expect(view<WheelView>(sim).treasures.u0).toEqual({ kimBai: 1, nhanDoi: 1, chuyenHoa: 1 });
    expect(view<WheelView>(sim).turn).toBe("u1");

    // u1, u2 quay thẻ thường cho tới lượt u0 bị phạt.
    for (const u of ["u1", "u2"]) {
      id = spinAndOpen(sim, u, "t1");
      act(sim, u, "resolve", { spinId: id, choice: {} });
    }
    id = spinAndOpen(sim, "u0", "p2");
    expectError(() => act(sim, "u0", "resolve", { spinId: id, choice: { useTreasure: "chuyenHoa", target: "u0" } }), 400);
    act(sim, "u0", "resolve", { spinId: id, choice: { useTreasure: "chuyenHoa", target: "u2" } });
    expect(view<WheelView>(sim).treasures.u0.chuyenHoa).toBe(0);
    expect(view<WheelView>(sim).log[0].note).toContain("C");

    expectError(() => act(sim, "u1", "undo"), 403);
    act(sim, "u0", "undo");
    const v = view<WheelView>(sim);
    expect(v.treasures.u0).toEqual({ kimBai: 1, nhanDoi: 1, chuyenHoa: 1 });
    expect(v.turn).toBe("u0");
    expect(v.log).toHaveLength(3);
  });

  it("đổi vận và cướp lộc chuyển đúng bảo vật; hoàn tác đổi lại", () => {
    const sim = newSim("wheel", ["A", "B"]);
    let id = spinAndOpen(sim, "u0", "s1"); // Kim bài cho A
    act(sim, "u0", "resolve", { spinId: id, choice: {} });
    id = spinAndOpen(sim, "u1", "s4"); // B đổi vận với A
    act(sim, "u1", "resolve", { spinId: id, choice: { target: "u0" } });
    expect(view<WheelView>(sim).treasures.u1?.kimBai).toBe(1);
    expect(view<WheelView>(sim).treasures.u0?.kimBai ?? 0).toBe(0);
    act(sim, "u0", "undo");
    expect(view<WheelView>(sim).treasures.u0?.kimBai).toBe(1);
  });

  it("thử thách chấm cả nhóm: người làm không tự chấm, kết quả phải khớp phiếu", () => {
    const sim = newSim("wheel", ["A", "B", "C"], { voting: true });
    const id = spinAndOpen(sim, "u0", "c1");
    act(sim, "u0", "startTimer", { spinId: id });
    expectError(() => act(sim, "u0", "vote", { spinId: id, vote: 1 }), 403);
    expectError(() => act(sim, "u0", "resolve", { spinId: id, choice: { challenge: "pass" } }), 409, "Chưa có ai chấm");
    act(sim, "u1", "vote", { spinId: id, vote: -1 });
    expectError(() => act(sim, "u1", "vote", { spinId: id, vote: 1 }), 409);
    expect(view<WheelView>(sim, "u1").votes).toEqual({ up: 0, down: 1, mine: -1 });
    expectError(() => act(sim, "u0", "resolve", { spinId: id, choice: { challenge: "pass" } }), 409);
    act(sim, "u0", "resolve", { spinId: id, choice: { challenge: "fail" } });
    expect(view<WheelView>(sim).log[0].note).toContain("không đạt");
  });

  it("chủ phòng bỏ qua lượt người offline; người đang giữ lượt rời phòng thì lượt chuyển tiếp", () => {
    const sim = newSim("wheel", ["A", "B", "C"]);
    act(sim, "u0", "spin", {}, rngFor("t1"));
    act(sim, "u0", "skipTurn");
    expect(view<WheelView>(sim).turn).toBe("u1");
    expect(view<WheelView>(sim).active).toBeNull();
    applyOutcome(sim, removePlayer(ctxOf(sim, "u1"), GAMES.wheel, "u1", "leave"));
    expect(view<WheelView>(sim).turn).toBe("u2");
  });

  it("đảo chiều và quay thêm lượt", () => {
    const sim = newSim("wheel", ["A", "B", "C"]);
    let id = spinAndOpen(sim, "u0", "s7");
    act(sim, "u0", "resolve", { spinId: id, choice: {} });
    expect(view<WheelView>(sim).turn).toBe("u2");
    id = spinAndOpen(sim, "u2", "s6");
    act(sim, "u2", "resolve", { spinId: id, choice: {} });
    expect(view<WheelView>(sim).turn).toBe("u2");
  });

  it("bộ thẻ đủ loại để thử", () => {
    for (const id of ["s1", "s4", "s6", "s7", "s8", "t1", "p2", "c1"]) expect(CARD_BY_ID.has(id)).toBe(true);
  });
});

// ---------------- Bốc thăm ----------------

describe("bốc thăm online", () => {
  it("mỗi người 1 quẻ chính + 1 lần xin lại, không trùng quẻ trong phòng", () => {
    const sim = newSim("fortune", ["A", "B", "C"]);
    act(sim, "u0", "draw", {}, () => 0);
    act(sim, "u1", "draw", {}, () => 0);
    const v = view<FortuneView>(sim);
    expect(v.draws).toHaveLength(2);
    expect(v.draws[0].fortuneId).not.toBe(v.draws[1].fortuneId);
    expectError(() => act(sim, "u0", "draw"), 409);
    act(sim, "u0", "redraw", {}, () => 0.99);
    expectError(() => act(sim, "u0", "redraw"), 409, "một lần");
    expectError(() => act(sim, "u2", "redraw"), 409, "chưa");
    const mine = view<FortuneView>(sim).draws.find((d) => d.playerId === "u0")!;
    expect(mine.rerolled).toBe(true);
    expect(mine.fortuneId).not.toBe(mine.firstId);
  });

  it("xin lại có thể ra quẻ “Trời đã cho mà còn chê”", () => {
    const sim = newSim("fortune", ["A", "B"]);
    act(sim, "u0", "draw", {}, () => 0.5);
    act(sim, "u0", "redraw", {}, () => 0.01);
    expect(view<FortuneView>(sim).draws[0].fortuneId).toBe("troi-cho");
  });

  it("quẻ nội bộ được làm sạch và trộn vào ống", () => {
    const sim = newSim("fortune", ["A", "B"], {
      customs: [{ title: "Quẻ của A", rank: "Đại cát", verse: ["a", "b"], meaning: "m", hack: "<script>" }],
      useCustoms: true,
    });
    const v = view<FortuneView>(sim);
    expect(v.customs[0].id).toBe("c-1");
    expect(JSON.stringify(v.customs)).not.toContain("script");
  });
});
