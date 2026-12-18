// Luật online của Vòng Quay Lì Xì. Bốc thẻ và xử lý thẻ dùng chung lib/lixi.ts với bản một máy.
import { z } from "zod";
import {
  CARD_BY_ID,
  CARD_TREASURE,
  ChoiceError,
  TREASURE_CARD_ID,
  drawSpin,
  emptyTreasures,
  resolveCard,
  type TreasureOp,
} from "../../lixi";
import type { TreasureKind, Treasures } from "../../types";
import {
  ActionError,
  type Ctx,
  type GameRules,
  type Outcome,
  type Row,
  type Write,
  eventWrite,
  iso,
  ms,
  namesOf,
  nextPlayerId,
  requireHost,
  requireMember,
} from "../engine";
import type { SpinView, WheelView } from "../types";

/** Thời gian quay (ms) và độ trễ trước khi quay, để các máy kịp nhận tín hiệu. */
export const SPIN_DURATION_MS = 4800;
export const SPIN_LEAD_MS = 600;

const createSchema = z.object({ voting: z.boolean().catch(false) });
type CreateInput = z.infer<typeof createSchema>;

type WheelState = { turn: string | null; direction: 1 | -1; active: string | null; spinNo: number };

function stateOf(ctx: Ctx): WheelState {
  const s = ctx.room.state;
  return {
    turn: s.turn ?? null,
    direction: s.direction === -1 ? -1 : 1,
    active: s.active ?? null,
    spinNo: s.spinNo ?? 0,
  };
}

const order = (ctx: Ctx) => ctx.players.map((p) => p.user_id);

/** Lượt hiện tại: nếu người giữ lượt đã rời phòng thì chuyển cho người đầu tiên. */
function currentTurn(ctx: Ctx): string | null {
  const t = stateOf(ctx).turn;
  return t && order(ctx).includes(t) ? t : (order(ctx)[0] ?? null);
}

function spins(ctx: Ctx): Row[] {
  return [...(ctx.rows.wheel_spins ?? [])].sort((a, b) => a.spin_no - b.spin_no);
}

function activeSpin(ctx: Ctx): Row | null {
  const id = stateOf(ctx).active;
  return id ? (spins(ctx).find((s) => s.id === id) ?? null) : null;
}

function requireActive(ctx: Ctx, spinId: string): Row {
  const spin = activeSpin(ctx);
  if (!spin || spin.id !== spinId) throw new ActionError(409, "Lượt quay này đã xong");
  return spin;
}

function unusedItems(ctx: Ctx): Row[] {
  return (ctx.rows.wheel_items ?? []).filter((i) => !i.used_at);
}

export function treasuresFromItems(items: Row[]): Record<string, Treasures> {
  const out: Record<string, Treasures> = {};
  for (const it of items) {
    if (it.used_at) continue;
    const kind = CARD_TREASURE[it.card_id];
    if (!kind) continue;
    out[it.player_id] ??= emptyTreasures();
    out[it.player_id][kind] += 1;
  }
  return out;
}

function toSpinView(s: Row): SpinView {
  return {
    id: s.id,
    no: s.spin_no,
    playerId: s.player_id,
    slot: s.slot_index,
    status: s.status,
    cardId: s.card_id ?? null,
    startedAt: ms(s.started_at),
    durationMs: s.duration_ms,
    timerStartAt: s.outcome?.timerStartAt ?? null,
    note: s.outcome?.note ?? "",
  };
}

function votesFor(ctx: Ctx, spinId: string | null) {
  const list = spinId ? (ctx.rows.wheel_votes ?? []).filter((v) => v.spin_id === spinId) : [];
  const mine = list.find((v) => v.user_id === ctx.userId)?.vote ?? null;
  return {
    up: list.filter((v) => v.vote === 1).length,
    down: list.filter((v) => v.vote === -1).length,
    mine: mine as 1 | -1 | null,
  };
}

function lastUndoable(ctx: Ctx): Row | null {
  const done = spins(ctx).filter((s) => s.status === "resolved" && !s.undone && s.outcome?.prevTurn !== undefined);
  return done[done.length - 1] ?? null;
}

/** Đổi các thay đổi bảo vật thành lệnh ghi vào wheel_items, kèm ảnh chụp trước đó để hoàn tác. */
function itemWrites(ctx: Ctx, ops: TreasureOp[], spinId: string): { writes: Write[]; before: Row[] } {
  const pool = unusedItems(ctx).map((i) => ({ ...i }));
  const writes: Write[] = [];
  const before = new Map<string, Row>();
  const remember = (it: Row) => {
    if (!before.has(it.id)) before.set(it.id, { id: it.id, player_id: it.player_id, used_at: it.used_at ?? null });
  };
  const take = (playerId: string, kind: TreasureKind) => {
    const it = pool.find((i) => i.player_id === playerId && i.card_id === TREASURE_CARD_ID[kind]);
    if (!it) throw new ActionError(400, "Không còn bảo vật này");
    return it;
  };

  for (const op of ops) {
    if (op.op === "add") {
      const id = ctx.uuid();
      writes.push({
        table: "wheel_items",
        op: "insert",
        values: { id, player_id: op.playerId, card_id: TREASURE_CARD_ID[op.kind], spin_id: spinId, created_at: iso(ctx.now) },
      });
    } else if (op.op === "use") {
      const it = take(op.playerId, op.kind);
      remember(it);
      pool.splice(pool.indexOf(it), 1);
      writes.push({ table: "wheel_items", op: "update", match: { id: it.id }, values: { used_at: iso(ctx.now) } });
    } else if (op.op === "move") {
      const it = take(op.from, op.kind);
      remember(it);
      it.player_id = op.to;
      writes.push({ table: "wheel_items", op: "update", match: { id: it.id }, values: { player_id: op.to } });
    } else {
      for (const it of pool.filter((i) => i.player_id === op.a || i.player_id === op.b)) {
        remember(it);
        const to = it.player_id === op.a ? op.b : op.a;
        writes.push({ table: "wheel_items", op: "update", match: { id: it.id }, values: { player_id: to } });
      }
      for (const it of pool) if (it.player_id === op.a) it.player_id = "__b";
      for (const it of pool) if (it.player_id === op.b) it.player_id = op.a;
      for (const it of pool) if (it.player_id === "__b") it.player_id = op.b;
    }
  }
  return { writes, before: [...before.values()] };
}

const choiceSchema = z.object({
  useTreasure: z.enum(["kimBai", "nhanDoi", "chuyenHoa"]).nullable().optional(),
  target: z.string().max(64).nullable().optional(),
  challenge: z.enum(["pass", "fail"]).nullable().optional(),
});

export const wheelRules: GameRules<WheelView, CreateInput> = {
  mode: "wheel",
  tables: ["wheel_spins", "wheel_items", "wheel_votes"],
  secretTables: ["wheel_secrets"],
  createSchema,
  create: (input, hostId) => ({
    settings: { voting: input.voting },
    state: { turn: hostId, direction: 1, active: null, spinNo: 0 },
  }),

  view(ctx) {
    const st = stateOf(ctx);
    const active = activeSpin(ctx);
    const log = spins(ctx)
      .filter((s) => s.status === "resolved" && !s.undone)
      .reverse()
      .slice(0, 40)
      .map(toSpinView);
    return {
      turn: currentTurn(ctx),
      direction: st.direction,
      voting: Boolean(ctx.room.settings.voting),
      active: active ? toSpinView(active) : null,
      log,
      treasures: treasuresFromItems(ctx.rows.wheel_items ?? []),
      votes: votesFor(ctx, active?.id ?? null),
      canUndo: !active && Boolean(lastUndoable(ctx)),
    };
  },

  actions: {
    spin: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireMember(ctx);
        const st = stateOf(ctx);
        if (st.active) throw new ActionError(409, "Đang có lượt quay chưa xong");
        if (ctx.players.length < 2) throw new ActionError(400, "Cần ít nhất 2 người trong phòng");
        if (currentTurn(ctx) !== ctx.userId) throw new ActionError(403, "Chưa tới lượt bạn");
        const { card, slot } = drawSpin(ctx.rng);
        const id = ctx.uuid();
        const spinNo = st.spinNo + 1;
        return {
          guard: true,
          state: { ...ctx.room.state, turn: ctx.userId, active: id, spinNo },
          writes: [
            {
              table: "wheel_spins",
              op: "insert",
              values: {
                id,
                spin_no: spinNo,
                player_id: ctx.userId,
                slot_index: slot,
                status: "spinning",
                started_at: iso(ctx.now + SPIN_LEAD_MS),
                duration_ms: SPIN_DURATION_MS,
                outcome: {},
                created_at: iso(ctx.now),
              },
            },
            // Thẻ thật nằm ở bảng bí mật cho tới khi xé bao.
            { table: "wheel_secrets", op: "insert", values: { spin_id: id, card_id: card.id } },
          ],
          reply: { spinId: id },
        };
      },
    },

    open: {
      schema: z.object({ spinId: z.string() }),
      run(ctx, input): Outcome {
        requireMember(ctx);
        const spin = requireActive(ctx, input.spinId);
        if (spin.player_id !== ctx.userId) throw new ActionError(403, "Chỉ người quay mới xé được bao");
        if (spin.status !== "spinning") return { guard: false, writes: [] };
        if (ctx.now < ms(spin.started_at) + spin.duration_ms - 500) throw new ActionError(409, "Vòng quay chưa dừng");
        const secret = (ctx.rows.wheel_secrets ?? []).find((s) => s.spin_id === spin.id);
        if (!secret) throw new ActionError(500, "Không tìm thấy thẻ của lượt này");
        return {
          guard: false,
          writes: [
            { table: "wheel_spins", op: "update", match: { id: spin.id }, values: { status: "opened", card_id: secret.card_id } },
            { table: "wheel_secrets", op: "delete", match: { spin_id: spin.id } },
          ],
        };
      },
    },

    startTimer: {
      schema: z.object({ spinId: z.string() }),
      run(ctx, input): Outcome {
        requireMember(ctx);
        const spin = requireActive(ctx, input.spinId);
        if (spin.player_id !== ctx.userId) throw new ActionError(403, "Chỉ người quay mới bấm được");
        if (spin.status !== "opened" || CARD_BY_ID.get(spin.card_id)?.type !== "thuThach") {
          throw new ActionError(400, "Lượt này không có thử thách");
        }
        if (spin.outcome?.timerStartAt) return { guard: false, writes: [] };
        return {
          guard: false,
          writes: [
            { table: "wheel_spins", op: "update", match: { id: spin.id }, values: { outcome: { ...spin.outcome, timerStartAt: ctx.now } } },
          ],
        };
      },
    },

    vote: {
      schema: z.object({ spinId: z.string(), vote: z.union([z.literal(1), z.literal(-1)]) }),
      run(ctx, input): Outcome {
        requireMember(ctx);
        const spin = requireActive(ctx, input.spinId);
        if (!ctx.room.settings.voting) throw new ActionError(400, "Phòng không bật chấm điểm cả nhóm");
        if (spin.status !== "opened" || CARD_BY_ID.get(spin.card_id)?.type !== "thuThach") {
          throw new ActionError(400, "Lượt này không có thử thách để chấm");
        }
        if (spin.player_id === ctx.userId) throw new ActionError(403, "Người làm thử thách không tự chấm");
        if (votesFor(ctx, spin.id).mine != null) throw new ActionError(409, "Bạn đã chấm rồi");
        return {
          guard: false,
          writes: [
            {
              table: "wheel_votes",
              op: "insert",
              values: { spin_id: spin.id, user_id: ctx.userId, vote: input.vote, created_at: iso(ctx.now) },
            },
          ],
        };
      },
    },

    resolve: {
      schema: z.object({ spinId: z.string(), choice: choiceSchema }),
      run(ctx, input): Outcome {
        requireMember(ctx);
        const spin = requireActive(ctx, input.spinId);
        if (spin.player_id !== ctx.userId) throw new ActionError(403, "Chỉ người quay mới chọn được");
        if (spin.status !== "opened") throw new ActionError(409, "Bao chưa được xé");
        const card = CARD_BY_ID.get(spin.card_id);
        if (!card) throw new ActionError(500, "Thẻ không hợp lệ");

        if (card.type === "thuThach" && ctx.room.settings.voting) {
          const v = votesFor(ctx, spin.id);
          if (v.up + v.down === 0) throw new ActionError(409, "Chưa có ai chấm");
          const verdict = v.up >= v.down ? "pass" : "fail";
          if (input.choice.challenge !== verdict) throw new ActionError(409, "Kết quả chấm vừa thay đổi, xem lại nhé");
        }

        const treasures = treasuresFromItems(ctx.rows.wheel_items ?? []);
        let r;
        try {
          r = resolveCard(card, ctx.userId, treasures, input.choice, namesOf(ctx), ctx.rng);
        } catch (e) {
          if (e instanceof ChoiceError) throw new ActionError(400, e.message);
          throw e;
        }
        const items = itemWrites(ctx, r.ops, spin.id);
        const st = stateOf(ctx);
        const direction = r.reverse ? ((st.direction * -1) as 1 | -1) : st.direction;
        const turn = r.extraTurn ? ctx.userId : nextPlayerId(order(ctx), ctx.userId, direction);
        return {
          guard: true,
          state: { ...ctx.room.state, turn, direction, active: null },
          writes: [
            ...items.writes,
            {
              table: "wheel_spins",
              op: "update",
              match: { id: spin.id },
              values: {
                status: "resolved",
                outcome: {
                  ...spin.outcome,
                  note: r.note,
                  choice: input.choice,
                  prevTurn: ctx.userId,
                  prevDirection: st.direction,
                  itemsBefore: items.before,
                },
              },
            },
            // id của event = id lượt quay, để hoàn tác đánh dấu đúng event.
            eventWrite(ctx, "wheel_resolved", { spinId: spin.id, cardId: card.id, note: r.note }, spin.id),
          ],
        };
      },
    },

    skipTurn: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireHost(ctx);
        const st = stateOf(ctx);
        const skipped = currentTurn(ctx);
        const spin = activeSpin(ctx);
        const writes: Write[] = [];
        if (spin) {
          writes.push(
            { table: "wheel_spins", op: "update", match: { id: spin.id }, values: { status: "resolved", outcome: { ...spin.outcome, note: "Bị bỏ qua lượt" } } },
            { table: "wheel_secrets", op: "delete", match: { spin_id: spin.id } },
          );
        }
        writes.push(eventWrite(ctx, "wheel_skip", { userId: skipped }));
        return {
          guard: true,
          state: { ...ctx.room.state, turn: nextPlayerId(order(ctx), skipped, st.direction), active: null },
          writes,
        };
      },
    },

    undo: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireHost(ctx);
        if (activeSpin(ctx)) throw new ActionError(409, "Đang có lượt quay, chờ xong rồi hoàn tác");
        const spin = lastUndoable(ctx);
        if (!spin) throw new ActionError(404, "Không còn lượt nào để hoàn tác");
        const before: Row[] = spin.outcome.itemsBefore ?? [];
        return {
          guard: true,
          state: { ...ctx.room.state, turn: spin.outcome.prevTurn, direction: spin.outcome.prevDirection ?? 1 },
          writes: [
            { table: "wheel_items", op: "delete", match: { spin_id: spin.id } },
            ...before.map(
              (b): Write => ({ table: "wheel_items", op: "update", match: { id: b.id }, values: { player_id: b.player_id, used_at: b.used_at } }),
            ),
            { table: "wheel_spins", op: "update", match: { id: spin.id }, values: { undone: true } },
            { table: "events", op: "update", match: { id: spin.id }, values: { undone: true } },
            eventWrite(ctx, "wheel_undo", { spinId: spin.id }),
          ],
        };
      },
    },

    setVoting: {
      schema: z.object({ voting: z.boolean() }),
      run(ctx, input): Outcome {
        requireHost(ctx);
        return { guard: false, settings: { ...ctx.room.settings, voting: input.voting }, writes: [] };
      },
    },
  },

  onLeave(ctx, leaver) {
    const st = stateOf(ctx);
    const out: { state?: Row; writes?: Write[] } = {};
    const spin = activeSpin(ctx);
    if (spin && spin.player_id === leaver.user_id) {
      out.writes = [
        { table: "wheel_spins", op: "update", match: { id: spin.id }, values: { status: "resolved", outcome: { ...spin.outcome, note: "Rời phòng" } } },
        { table: "wheel_secrets", op: "delete", match: { spin_id: spin.id } },
      ];
      out.state = { ...ctx.room.state, active: null };
    }
    if (st.turn === leaver.user_id) {
      // ctx.players đã bỏ người rời: lượt sang người ngồi kế bên theo chiều đang chơi.
      const rest = ctx.players;
      const next =
        st.direction === 1
          ? (rest.find((p) => p.seat > leaver.seat) ?? rest[0])
          : ([...rest].reverse().find((p) => p.seat < leaver.seat) ?? rest[rest.length - 1]);
      out.state = { ...(out.state ?? ctx.room.state), turn: next?.user_id ?? null };
    }
    return out;
  },
};
