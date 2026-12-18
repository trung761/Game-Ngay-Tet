// Lõi chung cho mọi trò online: kiểu dữ liệu phía server và các thao tác phòng dùng chung.
// Toàn bộ là hàm thuần (không gọi database) nên dễ kiểm thử; phần đọc/ghi nằm ở lib/online/server.ts.
import { z } from "zod";
import { pickColor } from "../colors";
import { HOST_TIMEOUT_MS, MAX_NAME_LENGTH, MAX_ROOM_PLAYERS, type Mode, type OnlinePlayer } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export type RoomRow = {
  id: string;
  code: string;
  host_id: string;
  /** Người tạo phòng (null với phòng tạo trước khi có cột này). */
  owner_id?: string | null;
  mode: Mode;
  settings: Row;
  state: Row;
  version: number;
  expires_at: string;
};

export type PlayerRow = {
  user_id: string;
  name: string;
  seat: number;
  color: string;
  joined_at: string;
  last_seen_at: string;
};

export type WriteTable =
  | "room_players"
  | "events"
  | "rounds"
  | "wheel_spins"
  | "wheel_secrets"
  | "wheel_items"
  | "wheel_votes"
  | "fortunes";

export type Write = {
  table: WriteTable;
  op: "insert" | "upsert" | "update" | "delete";
  values?: Row;
  match?: Row;
  conflict?: string[];
};

/** Kết quả một thao tác: những gì cần ghi, ghi trong một giao dịch. */
export type Outcome = {
  /** true: chỉ ghi nếu máy gửi lên đúng version hiện tại (chống bấm cùng lúc). */
  guard: boolean;
  state?: Row;
  settings?: Row;
  hostId?: string;
  deleteRoom?: boolean;
  writes: Write[];
  reply?: unknown;
};

export class ActionError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const CONFLICT_MESSAGE = "Vừa có người khác cập nhật";

export type Ctx = {
  room: RoomRow;
  /** Người đang thao tác (null khi chưa vào phòng). */
  me: PlayerRow | null;
  userId: string;
  /** Người chơi trong phòng, theo thứ tự chỗ ngồi. */
  players: PlayerRow[];
  /** Dữ liệu các bảng riêng của trò (đã lọc theo phòng). */
  rows: Record<string, Row[]>;
  now: number;
  rng: () => number;
  uuid: () => string;
};

export type ActionDef<I> = { schema: z.ZodType<I>; run: (ctx: Ctx, input: I) => Outcome };

/** Phần luật riêng của một trò. Thêm trò mới = viết một GameRules mới. */
export type GameRules<V = unknown, C = unknown> = {
  mode: Mode;
  /** Bảng riêng cần đọc khi xử lý thao tác / dựng trạng thái. */
  tables: string[];
  /** Bảng chỉ server được đọc (không đưa vào trạng thái gửi về máy). */
  secretTables?: string[];
  createSchema: z.ZodType<C>;
  create: (input: C, hostId: string) => { settings: Row; state: Row };
  view: (ctx: Ctx) => V;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  actions: Record<string, ActionDef<any>>;
  /** Gọi khi có người rời / bị mời ra: trả về phần trạng thái và dữ liệu cần sửa theo. */
  onLeave?: (ctx: Ctx, leaver: PlayerRow) => { state?: Row; writes?: Write[] };
};

// ---------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------

export const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : 0);
export const iso = (t: number): string => new Date(t).toISOString();

export function isHost(ctx: Ctx): boolean {
  return ctx.room.host_id === ctx.userId;
}

export function requireMember(ctx: Ctx): PlayerRow {
  if (!ctx.me) throw new ActionError(403, "Bạn không ở trong phòng này");
  return ctx.me;
}

export function requireHost(ctx: Ctx): PlayerRow {
  const me = requireMember(ctx);
  if (!isHost(ctx)) throw new ActionError(403, "Chỉ chủ phòng mới làm được việc này");
  return me;
}

export function eventWrite(ctx: Ctx, type: string, payload: Row = {}, id: string = ctx.uuid()): Write {
  return {
    table: "events",
    op: "insert",
    values: { id, user_id: ctx.userId, type, payload, created_at: iso(ctx.now), undone: false },
  };
}

export function toOnlinePlayer(p: PlayerRow): OnlinePlayer {
  return { id: p.user_id, name: p.name, color: p.color, seat: p.seat, lastSeenAt: ms(p.last_seen_at) };
}

export function namesOf(ctx: Ctx): Record<string, string> {
  return Object.fromEntries(ctx.players.map((p) => [p.user_id, p.name]));
}

/** Người kế tiếp theo thứ tự chỗ ngồi (direction 1 = xuôi, -1 = ngược). */
export function nextPlayerId(order: string[], current: string | null, direction: 1 | -1): string | null {
  if (order.length === 0) return null;
  const i = current ? order.indexOf(current) : -1;
  if (i < 0) return order[0];
  return order[(i + direction + order.length) % order.length];
}

// ---------------------------------------------------------------------
// Vào phòng, rời phòng, mời ra, nhận làm chủ phòng
// ---------------------------------------------------------------------

export const nameSchema = z
  .string()
  .transform((s) => s.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Nhập tên").max(MAX_NAME_LENGTH, `Tên tối đa ${MAX_NAME_LENGTH} ký tự`));

export const joinSchema = z.object({ name: nameSchema });

export function joinRoom(ctx: Ctx, name: string): Outcome {
  if (ctx.me) return { guard: false, writes: [] };
  if (ctx.players.length >= MAX_ROOM_PLAYERS) throw new ActionError(409, `Phòng đã đủ ${MAX_ROOM_PLAYERS} người`);
  if (ctx.players.some((p) => p.name.toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"))) {
    throw new ActionError(409, "Tên này đã có người dùng trong phòng");
  }
  const seat = ctx.players.reduce((m, p) => Math.max(m, p.seat + 1), 0);
  const color = pickColor(ctx.players.map((p) => p.color));
  const { [ctx.userId]: _wasFormer, ...former } = (ctx.room.state.former ?? {}) as Row;
  void _wasFormer;
  return {
    guard: false,
    state: { ...ctx.room.state, former },
    writes: [
      {
        table: "room_players",
        op: "insert",
        values: { user_id: ctx.userId, name, seat, color, joined_at: iso(ctx.now), last_seen_at: iso(ctx.now) },
      },
      eventWrite(ctx, "join", { name }),
    ],
  };
}

/** Bỏ một người khỏi phòng (tự rời hoặc bị mời ra). */
export function removePlayer(ctx: Ctx, rules: GameRules, userId: string, type: "leave" | "kick"): Outcome {
  const target = ctx.players.find((p) => p.user_id === userId);
  if (!target) throw new ActionError(404, "Người này không còn trong phòng");
  const rest = ctx.players.filter((p) => p.user_id !== userId);
  if (rest.length === 0) return { guard: false, deleteRoom: true, writes: [] };

  const after: Ctx = { ...ctx, players: rest };
  const game = rules.onLeave?.(after, target) ?? {};
  const former = { ...(ctx.room.state.former ?? {}), [userId]: { name: target.name, color: target.color } };
  return {
    guard: false,
    state: { ...ctx.room.state, ...(game.state ?? {}), former },
    hostId: ctx.room.host_id === userId ? rest[0].user_id : undefined,
    writes: [
      { table: "room_players", op: "delete", match: { user_id: userId } },
      ...(game.writes ?? []),
      eventWrite(ctx, type, { userId, name: target.name }),
    ],
  };
}

/** Ai được nhận làm chủ phòng khi chủ phòng mất kết nối: người kế tiếp (theo chỗ ngồi) còn đang online. */
export function hostSuccessor(ctx: Ctx): string | null {
  const order = ctx.players;
  const hostIdx = order.findIndex((p) => p.user_id === ctx.room.host_id);
  const host = order[hostIdx];
  if (host && ctx.now - ms(host.last_seen_at) < HOST_TIMEOUT_MS) return null;
  for (let k = 1; k <= order.length; k++) {
    const p = order[(Math.max(hostIdx, 0) + k) % order.length];
    if (p.user_id !== ctx.room.host_id && ctx.now - ms(p.last_seen_at) < HOST_TIMEOUT_MS) return p.user_id;
  }
  return null;
}

/** Người tạo phòng quay lại: lấy lại quyền chủ phòng bất cứ lúc nào. */
export function reclaimHost(ctx: Ctx): Outcome {
  requireMember(ctx);
  if (isHost(ctx)) return { guard: false, writes: [] };
  if ((ctx.room.owner_id ?? null) !== ctx.userId) throw new ActionError(403, "Chỉ người tạo phòng mới lấy lại quyền được");
  return { guard: false, hostId: ctx.userId, writes: [eventWrite(ctx, "reclaim_host", {})] };
}

export function claimHost(ctx: Ctx): Outcome {
  requireMember(ctx);
  if (isHost(ctx)) return { guard: false, writes: [] };
  if (hostSuccessor(ctx) !== ctx.userId) {
    throw new ActionError(409, "Chủ phòng vẫn đang kết nối, hoặc chưa tới lượt bạn nhận");
  }
  return { guard: true, hostId: ctx.userId, writes: [eventWrite(ctx, "claim_host", {})] };
}
