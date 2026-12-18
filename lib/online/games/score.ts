// Luật online của phần Tính điểm. Dùng lại các hàm thuần trong lib/scoring.ts.
import { z } from "zod";
import { MAX_IMPACT_TYPES, defaultRankPoints, validateRankPoints, validateRound } from "../../scoring";
import type { ImpactType, Player, RoundImpact } from "../../types";
import {
  ActionError,
  CONFLICT_MESSAGE,
  type Ctx,
  type GameRules,
  type Outcome,
  type Row,
  eventWrite,
  isHost,
  iso,
  ms,
  requireHost,
  requireMember,
} from "../engine";
import type { OnlineRound, ScoreView } from "../types";

const impactTypeSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(40),
  points: z.number().int().positive().max(1000),
});

const createSchema = z.object({
  gameName: z.string().trim().min(1).max(40).catch("Trò chơi"),
  rankPoints: z.array(z.number().int().min(-1000).max(1000)).max(10).nullable().catch(null),
  impactTypes: z.array(impactTypeSchema).max(MAX_IMPACT_TYPES).catch([]),
});
type CreateInput = z.infer<typeof createSchema>;

const ranksSchema = z.record(z.string(), z.number().int().min(1).max(10));
const impactInputSchema = z.object({
  id: z.string().min(1).max(40),
  typeId: z.string().min(1).max(40),
  gainerId: z.string().min(1).max(64),
  loserId: z.string().min(1).max(64),
});
const roundSchema = z.object({ ranks: ranksSchema, impacts: z.array(impactInputSchema).max(50) });

function settingsOf(ctx: Ctx): CreateInput & { anyoneCanEdit: boolean } {
  const s = ctx.room.settings;
  return {
    gameName: s.gameName ?? "Trò chơi",
    rankPoints: s.rankPoints ?? null,
    impactTypes: s.impactTypes ?? [],
    anyoneCanEdit: Boolean(s.anyoneCanEdit),
  };
}

/** Bảng điểm đang dùng: bảng chủ phòng tự đặt nếu đúng số người, không thì bảng mặc định. */
export function currentRankPoints(custom: number[] | null, n: number): number[] {
  return custom && custom.length === n ? custom : defaultRankPoints(n);
}

function asPlayers(ctx: Ctx): Player[] {
  return ctx.players.map((p) => ({ id: p.user_id, name: p.name, color: p.color }));
}

function canEdit(ctx: Ctx): void {
  requireMember(ctx);
  if (!isHost(ctx) && !settingsOf(ctx).anyoneCanEdit) {
    throw new ActionError(403, "Chỉ chủ phòng được nhập ván (chủ phòng có thể bật “Ai cũng được nhập”)");
  }
}

/** Gắn tên và điểm của loại tác động theo luật trên server (không tin dữ liệu máy gửi lên). */
function buildImpacts(types: ImpactType[], input: z.infer<typeof impactInputSchema>[]): RoundImpact[] {
  return input.map((imp, i) => {
    const t = types.find((x) => x.id === imp.typeId);
    if (!t) throw new ActionError(400, `Tác động ${i + 1}: loại không còn trong luật`);
    return { id: imp.id, typeId: t.id, name: t.name, points: t.points, gainerId: imp.gainerId, loserId: imp.loserId };
  });
}

function check(players: Player[], ranks: Record<string, number>, impacts: RoundImpact[]): void {
  const errors = validateRound(players, { ranks, impacts });
  const extra = Object.keys(ranks).filter((id) => !players.some((p) => p.id === id));
  if (extra.length) errors.push("Có người không còn trong phòng");
  if (errors.length) throw new ActionError(400, errors.join(" · "));
}

function roundsOf(ctx: Ctx): Row[] {
  return [...(ctx.rows.rounds ?? [])].sort((a, b) => a.round_no - b.round_no);
}

function findRound(ctx: Ctx, id: string): Row {
  const r = (ctx.rows.rounds ?? []).find((x) => x.id === id);
  if (!r) throw new ActionError(404, "Ván này không còn (có thể vừa bị xoá)");
  return r;
}

export const scoreRules: GameRules<ScoreView, CreateInput> = {
  mode: "score",
  tables: ["rounds"],
  createSchema,
  create: (input) => ({
    settings: { ...input, anyoneCanEdit: false },
    state: {},
  }),

  view(ctx) {
    const s = settingsOf(ctx);
    const rounds: OnlineRound[] = roundsOf(ctx).map((r, i) => ({
      id: r.id,
      no: i + 1,
      ranks: r.ranks,
      rankPoints: r.effects?.rankPoints ?? [],
      impacts: r.effects?.impacts ?? [],
      names: r.effects?.names ?? {},
      createdBy: r.created_by,
      createdAt: ms(r.created_at),
      updatedAt: r.updated_at,
    }));
    return {
      gameName: s.gameName,
      rankPoints: currentRankPoints(s.rankPoints, ctx.players.length),
      rankPointsCustom: Boolean(s.rankPoints && s.rankPoints.length === ctx.players.length),
      impactTypes: s.impactTypes,
      anyoneCanEdit: s.anyoneCanEdit,
      rounds,
    };
  },

  actions: {
    addRound: {
      schema: roundSchema,
      run(ctx, input): Outcome {
        canEdit(ctx);
        const players = asPlayers(ctx);
        if (players.length < 2) throw new ActionError(400, "Cần ít nhất 2 người trong phòng");
        const s = settingsOf(ctx);
        const impacts = buildImpacts(s.impactTypes, input.impacts);
        check(players, input.ranks, impacts);
        const rankPoints = currentRankPoints(s.rankPoints, players.length);
        const roundNo = roundsOf(ctx).reduce((m, r) => Math.max(m, r.round_no), 0) + 1;
        const id = ctx.uuid();
        const names = Object.fromEntries(players.map((p) => [p.id, p.name]));
        return {
          guard: false,
          writes: [
            {
              table: "rounds",
              op: "insert",
              values: {
                id,
                round_no: roundNo,
                ranks: input.ranks,
                effects: { rankPoints, impacts, names },
                created_by: ctx.userId,
                created_at: iso(ctx.now),
                updated_at: iso(ctx.now),
              },
            },
            eventWrite(ctx, "round_added", { roundId: id }),
          ],
          reply: { id },
        };
      },
    },

    updateRound: {
      schema: roundSchema.extend({ id: z.string(), baseUpdatedAt: z.string() }),
      run(ctx, input): Outcome {
        canEdit(ctx);
        const round = findRound(ctx, input.id);
        if (ms(round.updated_at) !== ms(input.baseUpdatedAt)) {
          throw new ActionError(409, `${CONFLICT_MESSAGE} ván này. Hãy tải lại ván rồi sửa tiếp.`);
        }
        // Ván cũ giữ nguyên những người đã chơi ván đó (kể cả người đã rời phòng).
        const names: Record<string, string> = round.effects?.names ?? {};
        const players: Player[] = Object.keys(round.ranks).map((id) => ({ id, name: names[id] ?? "?", color: "" }));
        const impacts = buildImpacts(settingsOf(ctx).impactTypes, input.impacts);
        check(players, input.ranks, impacts);
        return {
          guard: false,
          writes: [
            {
              table: "rounds",
              op: "update",
              match: { id: round.id, updated_at: round.updated_at },
              values: { ranks: input.ranks, effects: { ...round.effects, impacts }, updated_at: iso(ctx.now) },
            },
            eventWrite(ctx, "round_updated", { roundId: round.id }),
          ],
        };
      },
    },

    deleteRound: {
      schema: z.object({ id: z.string() }),
      run(ctx, input): Outcome {
        canEdit(ctx);
        const round = findRound(ctx, input.id);
        return {
          guard: false,
          writes: [
            { table: "rounds", op: "delete", match: { id: round.id } },
            eventWrite(ctx, "round_deleted", { roundId: round.id, ranks: round.ranks, effects: round.effects }),
          ],
        };
      },
    },

    clearRounds: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireHost(ctx);
        return {
          guard: true,
          writes: [{ table: "rounds", op: "delete" }, eventWrite(ctx, "rounds_cleared", { count: roundsOf(ctx).length })],
        };
      },
    },

    updateSettings: {
      schema: z.object({
        gameName: z.string().trim().min(1).max(40).optional(),
        rankPoints: z.array(z.number().int().min(-1000).max(1000)).max(10).nullable().optional(),
        impactTypes: z.array(impactTypeSchema).max(MAX_IMPACT_TYPES).optional(),
        anyoneCanEdit: z.boolean().optional(),
      }),
      run(ctx, input): Outcome {
        requireHost(ctx);
        if (input.rankPoints) {
          const errors = validateRankPoints(input.rankPoints, ctx.players.length);
          if (errors.length) throw new ActionError(400, errors.join(" · "));
        }
        const settings = { ...ctx.room.settings };
        for (const [k, v] of Object.entries(input)) if (v !== undefined) settings[k] = v;
        return { guard: true, settings, writes: [eventWrite(ctx, "settings", input)] };
      },
    },
  },
};
