import { handle, joinAction, json, requireUser } from "@/lib/online/server";

/** Vào phòng với một cái tên. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const userId = await requireUser(req);
    const { code } = await ctx.params;
    await joinAction(code, userId, await req.json());
    return json({ ok: true });
  });
}
