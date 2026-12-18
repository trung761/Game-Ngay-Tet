// Chạy file migration trên Postgres trong bộ nhớ (PGlite), giả lập vài thứ Supabase có sẵn,
// rồi kiểm tra RLS và hàm apply_room_action.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const DIR = join(__dirname, "..", "migrations");

const SUPABASE_STUBS = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated;
create publication supabase_realtime;
create schema realtime;
create table realtime.messages (id bigserial primary key, topic text not null, extension text not null, payload jsonb);
create function realtime.topic() returns text language sql stable as
  $$ select current_setting('realtime.topic', true) $$;
grant usage on schema realtime to anon, authenticated;
grant select, insert on realtime.messages to anon, authenticated;
grant usage on sequence realtime.messages_id_seq to anon, authenticated;
grant execute on function realtime.topic() to anon, authenticated;
alter table realtime.messages enable row level security;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`;

const ROOM = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const U1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const U2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const U3 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

let db: PGlite;

async function asUser<T>(uid: string, sql: string): Promise<T[]> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec(`reset role;`);
  }
}

async function act(room: string, expected: number | null, patch: object, writes: object[]) {
  const r = await db.query<{ v: number | null }>(`select public.apply_room_action($1, $2, $3, $4) as v`, [
    room,
    expected,
    JSON.stringify(patch),
    JSON.stringify(writes),
  ]);
  return r.rows[0].v;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(join(DIR, f), "utf8"));
  await db.exec(`
    insert into public.rooms (id, code, host_id, mode) values
      ('${ROOM}', 'TET27', '${U1}', 'wheel'),
      ('${OTHER}', 'XUAN9', '${U3}', 'score');
    insert into public.room_players (room_id, user_id, name, seat, color) values
      ('${ROOM}', '${U1}', 'A', 0, '#f00'),
      ('${ROOM}', '${U2}', 'B', 1, '#0f0'),
      ('${OTHER}', '${U3}', 'C', 0, '#00f');
  `);
}, 60_000);

describe("migration", () => {
  it("mã phòng bỏ ký tự dễ nhầm", async () => {
    await expect(db.exec(`insert into public.rooms (code, host_id, mode) values ('TET0O', '${U1}', 'score')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.rooms (code, host_id, mode) values ('ABCI1', '${U1}', 'score')`)).rejects.toThrow();
  });

  it("RLS: chỉ đọc được phòng mình đang ở", async () => {
    const rooms = await asUser<{ code: string }>(U1, `select code from public.rooms order by code`);
    expect(rooms.map((r) => r.code)).toEqual(["TET27"]);
    const players = await asUser<{ name: string }>(U2, `select name from public.room_players order by seat`);
    expect(players.map((p) => p.name)).toEqual(["A", "B"]);
    expect(await asUser(U3, `select * from public.room_players where room_id = '${ROOM}'`)).toHaveLength(0);
    // Người không ở phòng nào: không thấy gì.
    expect(await asUser("dddddddd-dddd-4ddd-8ddd-dddddddddddd", `select * from public.rooms`)).toHaveLength(0);
  });

  it("RLS: máy người chơi không ghi được", async () => {
    await expect(asUser(U1, `update public.rooms set version = 99 where id = '${ROOM}'`)).rejects.toThrow();
    await expect(
      asUser(U1, `insert into public.fortunes (room_id, player_id, fortune_id) values ('${ROOM}', '${U1}', 'q01')`),
    ).rejects.toThrow();
    await expect(asUser(U1, `select public.apply_room_action('${ROOM}', null, '{}', '[]')`)).rejects.toThrow();
  });

  it("bao lì xì chưa mở: không ai đọc được thẻ bí mật", async () => {
    const v = await act(ROOM, null, {}, [
      {
        table: "wheel_spins",
        op: "insert",
        values: {
          id: "33333333-3333-4333-8333-333333333333",
          spin_no: 1,
          player_id: U1,
          slot_index: 3,
          status: "spinning",
          started_at: new Date().toISOString(),
          duration_ms: 4000,
        },
      },
      { table: "wheel_secrets", op: "insert", values: { spin_id: "33333333-3333-4333-8333-333333333333", card_id: "s8" } },
    ]);
    expect(v).toBe(1);
    const spins = await asUser<{ card_id: string | null }>(U1, `select card_id from public.wheel_spins`);
    expect(spins).toEqual([{ card_id: null }]);
    await expect(asUser(U1, `select * from public.wheel_secrets`)).rejects.toThrow();
  });

  it("apply_room_action: khớp version thì ghi, lệch thì không", async () => {
    const cur = (await db.query<{ version: number }>(`select version from public.rooms where id = '${ROOM}'`)).rows[0].version;
    expect(await act(ROOM, cur - 1, { state: { x: 1 } }, [])).toBeNull();
    expect(await act(ROOM, cur, { state: { turn: U2 } }, [])).toBe(cur + 1);
    const room = (await db.query<{ state: unknown }>(`select state from public.rooms where id = '${ROOM}'`)).rows[0];
    expect(room.state).toEqual({ turn: U2 });
  });

  it("apply_room_action: upsert, update, delete và luôn bó trong đúng phòng", async () => {
    const spin = "33333333-3333-4333-8333-333333333333";
    await act(ROOM, null, {}, [{ table: "wheel_votes", op: "upsert", conflict: ["spin_id", "user_id"], values: { spin_id: spin, user_id: U2, vote: 1 } }]);
    await act(ROOM, null, {}, [{ table: "wheel_votes", op: "upsert", conflict: ["spin_id", "user_id"], values: { spin_id: spin, user_id: U2, vote: -1 } }]);
    const votes = (await db.query<{ vote: number }>(`select vote from public.wheel_votes`)).rows;
    expect(votes).toEqual([{ vote: -1 }]);

    await act(ROOM, null, {}, [
      { table: "wheel_spins", op: "update", match: { id: spin }, values: { status: "opened", card_id: "s8" } },
      { table: "wheel_secrets", op: "delete", match: { spin_id: spin } },
    ]);
    const s = (await db.query<{ status: string; card_id: string }>(`select status, card_id from public.wheel_spins`)).rows[0];
    expect(s).toEqual({ status: "opened", card_id: "s8" });
    expect((await db.query(`select * from public.wheel_secrets`)).rows).toHaveLength(0);

    // Xoá "mọi người chơi" của phòng ROOM không đụng tới phòng OTHER.
    await act(ROOM, null, {}, [{ table: "room_players", op: "delete", match: { user_id: U3 } }]);
    expect((await db.query(`select * from public.room_players where user_id = '${U3}'`)).rows).toHaveLength(1);
    // Cố chèn dữ liệu sang phòng khác: room_id bị ép về đúng phòng.
    await act(ROOM, null, {}, [{ table: "fortunes", op: "insert", values: { room_id: OTHER, player_id: U1, fortune_id: "q01" } }]);
    const f = (await db.query<{ room_id: string }>(`select room_id from public.fortunes`)).rows;
    expect(f).toEqual([{ room_id: ROOM }]);
    // Bảng không nằm trong danh sách: bị từ chối, và cả giao dịch không ghi gì.
    const before = (await db.query<{ version: number }>(`select version from public.rooms where id = '${ROOM}'`)).rows[0].version;
    await expect(act(ROOM, null, {}, [{ table: "rooms", op: "delete" }])).rejects.toThrow();
    const after = (await db.query<{ version: number }>(`select version from public.rooms where id = '${ROOM}'`)).rows[0].version;
    expect(after).toBe(before);
  });

  it("mỗi người tối đa 1 quẻ chính và 1 quẻ xin lại", async () => {
    await expect(act(ROOM, null, {}, [{ table: "fortunes", op: "insert", values: { player_id: U1, fortune_id: "q02" } }])).rejects.toThrow();
    await act(ROOM, null, {}, [{ table: "fortunes", op: "insert", values: { player_id: U1, fortune_id: "q03", is_redraw: true } }]);
    expect((await db.query(`select * from public.fortunes`)).rows).toHaveLength(2);
  });

  it("giới hạn tần suất", async () => {
    const hit = async () =>
      (await db.query<{ ok: boolean }>(`select public.hit_rate_limit('${U1}', 'create', 2, 600) as ok`)).rows[0].ok;
    expect([await hit(), await hit(), await hit()]).toEqual([true, true, false]);
  });

  it("kênh Realtime: chỉ thành viên phòng vào được, chỉ gửi presence", async () => {
    const send = async (uid: string, topic: string, extension: string) => {
      await db.exec(`set role authenticated;
        select set_config('request.jwt.claim.sub', '${uid}', false), set_config('realtime.topic', '${topic}', false);`);
      try {
        await db.query(`insert into realtime.messages (topic, extension) values ($1, $2)`, [topic, extension]);
        return true;
      } catch {
        return false;
      } finally {
        await db.exec(`reset role;`);
      }
    };
    expect(await send(U2, "room:TET27", "presence")).toBe(true); // thành viên
    expect(await send(U3, "room:TET27", "presence")).toBe(false); // người ngoài
    expect(await send(U2, "room:TET27", "broadcast")).toBe(false); // không cho broadcast tuỳ ý
    expect(await send(U2, "room:XUAN9", "presence")).toBe(false); // phòng khác
    await db.exec(`select set_config('realtime.topic', 'room:TET27', false)`);
    const seen = async (uid: string) => {
      await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
      try {
        return (await db.query(`select * from realtime.messages`)).rows.length;
      } finally {
        await db.exec(`reset role;`);
      }
    };
    expect(await seen(U1)).toBe(1);
    expect(await seen(U3)).toBe(0);
  });

  it("mã giữ chỗ: chuyển cả chỗ ngồi (kể cả quyền chủ phòng) sang máy mới", async () => {
    const U4 = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const U5 = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    await db.exec(`
      insert into public.player_keys (room_id, user_id, key_hash) values ('${ROOM}', '${U1}', 'hash-u1'), ('${ROOM}', '${U2}', 'hash-u2');
      insert into public.events (room_id, user_id, type, payload) values ('${ROOM}', '${U1}', 'test', '{"by": "${U1}", "list": ["${U1}", "${U2}"]}');
      update public.rooms set state = '{"turn": "${U1}"}', owner_id = host_id where id = '${ROOM}';
    `);
    const call = async (hash: string, uid: string) =>
      (await db.query<{ old: string | null }>(`select public.reclaim_seat($1, $2, $3) as old`, [ROOM, hash, uid])).rows[0].old;

    expect(await call("sai-ma", U4)).toBeNull();
    await expect(call("hash-u1", U2)).rejects.toThrow(/already_member/); // đã ở trong phòng thì không chiếm chỗ người khác
    expect(await call("hash-u1", U4)).toBe(U1);

    const room = (await db.query<{ host_id: string; owner_id: string; state: { turn: string } }>(`select host_id, owner_id, state from public.rooms where id = '${ROOM}'`)).rows[0];
    expect(room.host_id).toBe(U4);
    expect(room.owner_id).toBe(U4);
    expect(room.state.turn).toBe(U4);
    const players = (await db.query<{ user_id: string }>(`select user_id from public.room_players where room_id = '${ROOM}' order by seat`)).rows.map((r) => r.user_id);
    expect(players).toEqual([U4, U2]);
    const ev = (await db.query<{ user_id: string; payload: { by: string; list: string[] } }>(`select user_id, payload from public.events where type = 'test'`)).rows[0];
    expect(ev.user_id).toBe(U4);
    expect(ev.payload).toEqual({ by: U4, list: [U4, U2] });
    // Mã vẫn dùng được tiếp (chuyển lần nữa), người khác không bị ảnh hưởng.
    expect(await call("hash-u1", U5)).toBe(U4);
    expect((await asUser(U5, `select * from public.rooms`)).length).toBe(1);
    expect((await asUser(U4, `select * from public.rooms`)).length).toBe(0);
    // Người đã bị mời ra / rời phòng thì mã hết tác dụng.
    await db.exec(`delete from public.room_players where room_id = '${ROOM}' and user_id = '${U2}'`);
    expect(await call("hash-u2", U4)).toBeNull();
    // Máy người chơi không đọc được bảng mã, không gọi được hàm.
    await expect(asUser(U2, `select * from public.player_keys`)).rejects.toThrow();
    await expect(asUser(U2, `select public.reclaim_seat('${ROOM}', 'hash-u2', '${U4}')`)).rejects.toThrow();
  });

  it("dọn phòng quá hạn (xoá kèm mọi dữ liệu con)", async () => {
    await db.exec(`update public.rooms set expires_at = now() - interval '1 minute' where id = '${ROOM}'`);
    const n = (await db.query<{ n: number }>(`select public.cleanup_expired_rooms() as n`)).rows[0].n;
    expect(n).toBe(1);
    expect((await db.query(`select * from public.room_players where room_id = '${ROOM}'`)).rows).toHaveLength(0);
    expect((await db.query(`select * from public.fortunes`)).rows).toHaveLength(0);
    expect((await db.query(`select * from public.rooms`)).rows).toHaveLength(1);
  });

  it("xoá phòng qua delete_room", async () => {
    await act(OTHER, null, { delete_room: true }, []);
    expect((await db.query(`select * from public.rooms`)).rows).toHaveLength(0);
  });
});
