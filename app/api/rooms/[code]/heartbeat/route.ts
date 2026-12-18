import { handle, heartbeat, json, requireUser } from "@/lib/online/server";

/** Nhịp “còn sống” của máy, dùng để chuyển chủ phòng khi chủ phòng mất kết nối lâu. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const userId = await requireUser(req);
    const { code } = await ctx.params;
    await heartbeat(code, userId);
    return json({ ok: true });
  });
}
