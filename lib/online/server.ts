import "server-only";
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { supabaseAdmin, SERVER_ONLINE_ENABLED } from "../supabase/admin";
import { CODE_ALPHABET, makeRoomCode, isValidCode } from "./code";
import {
  ActionError,
  CONFLICT_MESSAGE,
  type Ctx,
  type Outcome,
  type PlayerRow,
  type RoomRow,
  type Row,
  claimHost,
  reclaimHost,
  joinRoom,
  joinSchema,
  nameSchema,
  removePlayer,
  requireHost,
  requireMember,
  toOnlinePlayer,
} from "./engine";
import { GAMES } from "./games";
import type { Mode, RoomPreview, RoomSnapshot } from "./types";

// Thông báo lỗi kiểm tra dữ liệu bằng tiếng Việt.
z.config(z.locales.vi());
import { MAX_ROOM_PLAYERS } from "./types";

/** Số ngẫu nhiên [0, 1) bằng crypto của Node: dùng cho mọi kết quả ngẫu nhiên online. */
export function cryptoRng(): number {
  return randomBytes(6).readUIntBE(0, 6) / 2 ** 48;
}

// ---------------------------------------------------------------------
// Trả lời API
// ---------------------------------------------------------------------

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Bọc một Route Handler: đổi lỗi thành JSON { error } với mã HTTP phù hợp. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  if (!SERVER_ONLINE_ENABLED) return json({ error: "Chưa cài đặt chế độ online" }, 503);
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ActionError) return json({ error: e.message }, e.status);
    if (e instanceof z.ZodError) return json({ error: e.issues.map((i) => i.message).join(" · ") || "Dữ liệu không hợp lệ" }, 400);
    console.error(e);
    return json({ error: "Lỗi máy chủ, thử lại sau" }, 500);
  }
}

/** Xác thực người gọi bằng access token của phiên ẩn danh Supabase. */
export async function requireUser(req: Request): Promise<string> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new ActionError(401, "Chưa có danh tính, tải lại trang nhé");
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) throw new ActionError(401, "Phiên đã hết hạn, tải lại trang nhé");
  return data.user.id;
}

/** Đọc JSON từ request, chặn body quá lớn (chống làm nghẽn server). */
export async function readJson(req: Request, maxBytes = 32 * 1024): Promise<unknown> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw new ActionError(413, "Dữ liệu gửi lên quá lớn");
  const text = await req.text();
  if (text.length > maxBytes) throw new ActionError(413, "Dữ liệu gửi lên quá lớn");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new ActionError(400, "Dữ liệu không hợp lệ");
  }
}

async function rateLimit(userId: string, action: string, max: number, windowSeconds: number): Promise<void> {
  const { data, error } = await supabaseAdmin().rpc("hit_rate_limit", {
    p_user: userId,
    p_action: action,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  if (!data) throw new ActionError(429, "Bạn thao tác nhanh quá, chờ vài phút rồi thử lại");
}

// ---------------------------------------------------------------------
// Đọc dữ liệu
// ---------------------------------------------------------------------

async function loadRoom(code: string): Promise<RoomRow> {
  if (!isValidCode(code)) throw new ActionError(404, "Mã phòng không đúng");
  const { data, error } = await supabaseAdmin()
    .from("rooms")
    .select("id, code, host_id, owner_id, mode, settings, state, version, expires_at")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  if (!data || Date.parse(data.expires_at) < Date.now()) throw new ActionError(404, "Không tìm thấy phòng (có thể đã hết hạn)");
  return data as RoomRow;
}

async function loadCtx(code: string, userId: string): Promise<Ctx> {
  const room = await loadRoom(code);
  const db = supabaseAdmin();
  const rules = GAMES[room.mode];
  const tables = [...rules.tables, ...(rules.secretTables ?? [])];
  const [players, ...tableRows] = await Promise.all([
    db.from("room_players").select("user_id, name, seat, color, joined_at, last_seen_at").eq("room_id", room.id).order("seat"),
    ...tables.map((t) => db.from(t).select("*").eq("room_id", room.id)),
  ]);
  if (players.error) throw players.error;
  const rows: Record<string, Row[]> = {};
  tables.forEach((t, i) => {
    const r = tableRows[i];
    if (r.error) throw r.error;
    rows[t] = r.data ?? [];
  });
  const list = (players.data ?? []) as PlayerRow[];
  return {
    room,
    me: list.find((p) => p.user_id === userId) ?? null,
    userId,
    players: list,
    rows,
    now: Date.now(),
    rng: cryptoRng,
    uuid: randomUUID,
  };
}

export function snapshotOf(ctx: Ctx): RoomSnapshot {
  const rules = GAMES[ctx.room.mode];
  return {
    id: ctx.room.id,
    code: ctx.room.code,
    mode: ctx.room.mode,
    hostId: ctx.room.host_id,
    ownerId: ctx.room.owner_id ?? ctx.room.host_id,
    version: ctx.room.version,
    me: ctx.userId,
    players: ctx.players.map(toOnlinePlayer),
    former: ctx.room.state.former ?? {},
    serverNow: ctx.now,
    expiresAt: Date.parse(ctx.room.expires_at),
    game: rules.view(ctx),
  };
}

/** Trạng thái phòng cho người trong phòng; người ngoài chỉ thấy bản xem trước. */
export async function getRoom(code: string, userId: string): Promise<{ member: true; room: RoomSnapshot } | { member: false; preview: RoomPreview }> {
  let ctx: Ctx;
  try {
    ctx = await loadCtx(code, userId);
  } catch (e) {
    // Mã sai cũng tính lượt, để không dò được mã phòng nào đang tồn tại.
    if (e instanceof ActionError && e.status === 404) await rateLimit(userId, "peek", 40, 600);
    throw e;
  }
  if (!ctx.me) {
    // Chống dò mã phòng: người ngoài chỉ được xem thử có giới hạn.
    await rateLimit(userId, "peek", 40, 600);
    return {
      member: false,
      preview: { code: ctx.room.code, mode: ctx.room.mode, playerCount: ctx.players.length, full: ctx.players.length >= MAX_ROOM_PLAYERS },
    };
  }
  return { member: true, room: snapshotOf(ctx) };
}

// ---------------------------------------------------------------------
// Ghi dữ liệu
// ---------------------------------------------------------------------

async function apply(ctx: Ctx, out: Outcome): Promise<number | null> {
  const patch: Row = {};
  if (out.state) patch.state = out.state;
  if (out.settings) patch.settings = out.settings;
  if (out.hostId) patch.host_id = out.hostId;
  if (out.deleteRoom) patch.delete_room = true;
  const { data, error } = await supabaseAdmin().rpc("apply_room_action", {
    p_room: ctx.room.id,
    // Luôn khớp với version lúc server đọc dữ liệu: nếu có ai ghi xen vào giữa thì tính lại.
    p_expected: ctx.room.version,
    p_room_patch: patch,
    p_writes: out.writes,
  });
  if (error) {
    // Trùng khoá (hai người cùng ghi một thứ): coi như xung đột để tính lại.
    if (error.code === "23505") return null;
    throw error;
  }
  return data as number | null;
}

const actionSchema = z.object({
  type: z.string().min(1).max(40),
  input: z.unknown().optional(),
  /** Version máy đang thấy. Thao tác cần “đúng lượt” sẽ bị từ chối nếu lệch. */
  version: z.number().int().optional(),
});

/** Chạy một thao tác trong phòng. Ghi trong một giao dịch; tự thử lại nếu có người ghi xen vào. */
export async function runAction(code: string, userId: string, body: unknown): Promise<{ version: number; reply?: unknown }> {
  const req = actionSchema.parse(body);
  // Chống spam thao tác (bấm liên tục / script): dư sức cho người chơi thật.
  await rateLimit(userId, "action", 120, 60);
  for (let attempt = 0; attempt < 4; attempt++) {
    const ctx = await loadCtx(code, userId);
    const out = decide(ctx, req.type, req.input ?? {});
    if (out.guard && req.version !== undefined && req.version !== ctx.room.version) {
      throw new ActionError(409, CONFLICT_MESSAGE);
    }
    if (out.writes.length === 0 && !out.state && !out.settings && !out.hostId && !out.deleteRoom) {
      return { version: ctx.room.version, reply: out.reply };
    }
    const v = await apply(ctx, out);
    if (v !== null) return { version: v, reply: out.reply };
    if (out.guard) throw new ActionError(409, CONFLICT_MESSAGE);
  }
  throw new ActionError(409, `${CONFLICT_MESSAGE}, thử lại nhé`);
}

/** Chọn và chạy luật cho một thao tác (thao tác chung của phòng hoặc thao tác riêng của trò). */
export function decide(ctx: Ctx, type: string, input: unknown): Outcome {
  const rules = GAMES[ctx.room.mode];
  switch (type) {
    case "leave":
      requireMember(ctx);
      return removePlayer(ctx, rules, ctx.userId, "leave");
    case "kick": {
      requireHost(ctx);
      const { userId } = z.object({ userId: z.string() }).parse(input);
      if (userId === ctx.userId) throw new ActionError(400, "Muốn rời phòng thì bấm “Rời phòng”");
      return removePlayer(ctx, rules, userId, "kick");
    }
    case "claimHost":
      return claimHost(ctx);
    case "reclaimHost":
      return reclaimHost(ctx);
  }
  const def = rules.actions[type];
  if (!def) throw new ActionError(400, "Thao tác không hợp lệ");
  return def.run(ctx, def.schema.parse(input));
}

// ---------------------------------------------------------------------
// Mã giữ chỗ: đổi máy / đổi trình duyệt vẫn lấy lại đúng chỗ (kể cả quyền chủ phòng)
// ---------------------------------------------------------------------

/** 10 ký tự (bảng chữ của mã phòng), dạng XXXXX-XXXXX. Server chỉ lưu mã băm. */
function makeSeatKey(): string {
  let s = "";
  for (let i = 0; i < 10; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

function hashSeatKey(roomId: string, key: string): string {
  const clean = key.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return createHash("sha256").update(`${roomId}:${clean}`).digest("hex");
}

async function issueSeatKey(roomId: string, userId: string): Promise<string> {
  const key = makeSeatKey();
  const { error } = await supabaseAdmin()
    .from("player_keys")
    .upsert({ room_id: roomId, user_id: userId, key_hash: hashSeatKey(roomId, key) }, { onConflict: "room_id,user_id" });
  if (error) throw error;
  return key;
}

/** Người trong phòng tạo mã giữ chỗ mới (mã cũ hết hiệu lực). */
export async function newSeatKey(code: string, userId: string): Promise<{ key: string }> {
  const room = await loadRoom(code);
  const { data, error } = await supabaseAdmin().from("room_players").select("user_id").eq("room_id", room.id).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError(403, "Bạn không ở trong phòng này");
  await rateLimit(userId, "seatkey", 10, 600);
  return { key: await issueSeatKey(room.id, userId) };
}

const reclaimSchema = z.object({ key: z.string().trim().min(10).max(20) });

/** Dùng mã giữ chỗ để lấy lại chỗ cũ trên máy này. */
export async function reclaimSeat(code: string, userId: string, body: unknown): Promise<{ ok: true }> {
  const { key } = reclaimSchema.parse(body);
  // Chặn đoán mã: 10 lần / 10 phút (mã có ~10^14 khả năng).
  await rateLimit(userId, "reclaim", 10, 600);
  const room = await loadRoom(code);
  const { data, error } = await supabaseAdmin().rpc("reclaim_seat", {
    p_room: room.id,
    p_key_hash: hashSeatKey(room.id, key),
    p_new: userId,
  });
  if (error) {
    if (/already_member/.test(error.message)) throw new ActionError(409, "Máy này đang có chỗ khác trong phòng rồi");
    throw error;
  }
  if (!data) throw new ActionError(404, "Mã giữ chỗ không đúng (hoặc đã được tạo mã mới)");
  return { ok: true };
}

export async function joinAction(code: string, userId: string, body: unknown): Promise<{ key?: string }> {
  const { name } = joinSchema.parse(body);
  const pre = await loadCtx(code, userId);
  if (pre.me) return {};
  await rateLimit(userId, "join", 20, 600);
  for (let attempt = 0; attempt < 4; attempt++) {
    const ctx = attempt === 0 ? pre : await loadCtx(code, userId);
    if (ctx.me) return {};
    if ((await apply(ctx, joinRoom(ctx, name))) !== null) return { key: await issueSeatKey(ctx.room.id, userId) };
  }
  throw new ActionError(409, `${CONFLICT_MESSAGE}, thử lại nhé`);
}

/** Nhịp “còn sống”: chỉ cập nhật last_seen_at, không đổi version (không làm các máy khác tải lại). */
export async function heartbeat(code: string, userId: string): Promise<void> {
  const room = await loadRoom(code);
  const { error } = await supabaseAdmin()
    .from("room_players")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("room_id", room.id)
    .eq("user_id", userId);
  if (error) throw error;
}

const createSchema = z.object({
  mode: z.enum(["score", "wheel", "fortune"]),
  name: nameSchema,
  options: z.unknown().optional(),
});

export async function createRoom(userId: string, body: unknown): Promise<{ code: string; key: string }> {
  const req = createSchema.parse(body);
  await rateLimit(userId, "create", 6, 600);
  const db = supabaseAdmin();
  // Dọn phòng quá hạn mỗi khi có người tạo phòng mới (ngoài Cron hằng ngày).
  await db.rpc("cleanup_expired_rooms");

  const rules = GAMES[req.mode as Mode];
  const { settings, state } = rules.create(rules.createSchema.parse(req.options ?? {}), userId);
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeRoomCode((n) => randomInt(n));
    const { data, error } = await db
      .from("rooms")
      .insert({ code, host_id: userId, owner_id: userId, mode: req.mode, settings, state })
      .select("id, code, host_id, owner_id, mode, settings, state, version, expires_at")
      .single();
    if (error?.code === "23505") continue; // trùng mã: thử mã khác
    if (error) throw error;
    const ctx: Ctx = {
      room: data as RoomRow,
      me: null,
      userId,
      players: [],
      rows: {},
      now: Date.now(),
      rng: cryptoRng,
      uuid: randomUUID,
    };
    const out = joinRoom(ctx, req.name);
    if ((await apply(ctx, { ...out, writes: [...out.writes, { table: "events", op: "insert", values: { id: randomUUID(), user_id: userId, type: "create", payload: { mode: req.mode } } }] })) === null) {
      throw new ActionError(500, "Không tạo được phòng");
    }
    return { code, key: await issueSeatKey(ctx.room.id, userId) };
  }
  throw new ActionError(500, "Không tạo được mã phòng, thử lại nhé");
}

/** Phòng gần nhất máy này đang ở (để mở lại trang thì tự quay về). */
export async function myRoom(userId: string): Promise<{ code: string; mode: Mode } | null> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("room_players")
    .select("joined_at, rooms!inner(code, mode, expires_at)")
    .eq("user_id", userId)
    .gt("rooms.expires_at", new Date().toISOString())
    .order("joined_at", { ascending: false })
    .limit(1);
  if (error) throw error;
  const r = data?.[0]?.rooms as unknown as { code: string; mode: Mode } | undefined;
  return r ? { code: r.code, mode: r.mode } : null;
}

export async function cleanup(): Promise<number> {
  const { data, error } = await supabaseAdmin().rpc("cleanup_expired_rooms");
  if (error) throw error;
  return data as number;
}
