// Luật online của Bốc Thăm Đầu Năm. Chọn quẻ dùng chung lib/fortune.ts với bản một máy.
import { z } from "zod";
import type { Fortune } from "../../fortune-types";
import { fortunePool, pickFortune, rerollFortune } from "../../fortune";
import { sanitizeFortuneItem } from "../../storage";
import { ActionError, type GameRules, type Outcome, type Row, eventWrite, iso, ms, requireHost, requireMember } from "../engine";
import type { FortuneDrawView, FortuneView } from "../types";

const MAX_CUSTOMS = 60;

const createSchema = z.object({
  customs: z.array(z.record(z.string(), z.unknown())).max(MAX_CUSTOMS).catch([]),
  useCustoms: z.boolean().catch(true),
});
type CreateInput = z.infer<typeof createSchema>;

function customsOf(settings: Row): Fortune[] {
  return Array.isArray(settings.customs) ? settings.customs : [];
}

function drawsOf(rows: Row[]): FortuneDrawView[] {
  const byPlayer = new Map<string, { main?: Row; redraw?: Row }>();
  for (const r of rows) {
    const e = byPlayer.get(r.player_id) ?? {};
    if (r.is_redraw) e.redraw = r;
    else e.main = r;
    byPlayer.set(r.player_id, e);
  }
  const out: FortuneDrawView[] = [];
  for (const [playerId, e] of byPlayer) {
    if (!e.main) continue;
    const cur = e.redraw ?? e.main;
    out.push({ playerId, fortuneId: cur.fortune_id, firstId: e.main.fortune_id, rerolled: Boolean(e.redraw), at: ms(cur.created_at) });
  }
  return out.sort((a, b) => a.at - b.at);
}

export const fortuneRules: GameRules<FortuneView, CreateInput> = {
  mode: "fortune",
  tables: ["fortunes"],
  createSchema,
  create: (input) => ({
    settings: {
      // Quẻ nội bộ được làm sạch giống lúc đọc từ localStorage, id đặt lại cho chắc chắn không trùng.
      customs: input.customs.map((c, i) => ({ ...sanitizeFortuneItem(c, i), id: `c-${i + 1}` })),
      useCustoms: input.useCustoms,
    },
    state: {},
  }),

  view(ctx) {
    return {
      customs: customsOf(ctx.room.settings),
      useCustoms: Boolean(ctx.room.settings.useCustoms),
      draws: drawsOf(ctx.rows.fortunes ?? []),
    };
  },

  actions: {
    draw: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireMember(ctx);
        const rows = ctx.rows.fortunes ?? [];
        if (rows.some((r) => r.player_id === ctx.userId && !r.is_redraw)) throw new ActionError(409, "Bạn đã xin quẻ rồi");
        const pool = fortunePool(customsOf(ctx.room.settings), Boolean(ctx.room.settings.useCustoms));
        // Không trùng quẻ trong phòng (trừ khi đã hết quẻ).
        const f = pickFortune(pool, ctx.rng, rows.map((r) => r.fortune_id));
        return {
          guard: false,
          writes: [
            { table: "fortunes", op: "insert", values: { player_id: ctx.userId, fortune_id: f.id, is_redraw: false, created_at: iso(ctx.now) } },
            eventWrite(ctx, "fortune_draw", { fortuneId: f.id }),
          ],
          reply: { fortuneId: f.id },
        };
      },
    },

    redraw: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireMember(ctx);
        const rows = ctx.rows.fortunes ?? [];
        const mine = rows.filter((r) => r.player_id === ctx.userId);
        if (!mine.some((r) => !r.is_redraw)) throw new ActionError(409, "Bạn chưa xin quẻ");
        if (mine.some((r) => r.is_redraw)) throw new ActionError(409, "Mỗi người chỉ được xin lại một lần");
        const pool = fortunePool(customsOf(ctx.room.settings), Boolean(ctx.room.settings.useCustoms));
        const f = rerollFortune(pool, rows.map((r) => r.fortune_id), ctx.rng);
        return {
          guard: false,
          writes: [
            { table: "fortunes", op: "insert", values: { player_id: ctx.userId, fortune_id: f.id, is_redraw: true, created_at: iso(ctx.now) } },
            eventWrite(ctx, "fortune_redraw", { fortuneId: f.id }),
          ],
          reply: { fortuneId: f.id },
        };
      },
    },

    reset: {
      schema: z.object({}),
      run(ctx): Outcome {
        requireHost(ctx);
        return { guard: true, writes: [{ table: "fortunes", op: "delete" }, eventWrite(ctx, "fortune_reset", {})] };
      },
    },

    setUseCustoms: {
      schema: z.object({ useCustoms: z.boolean() }),
      run(ctx, input): Outcome {
        requireHost(ctx);
        return { guard: false, settings: { ...ctx.room.settings, useCustoms: input.useCustoms }, writes: [] };
      },
    },
  },
};
