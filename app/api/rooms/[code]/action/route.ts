import { handle, json, requireUser, runAction, readJson } from "@/lib/online/server";

/** Mọi thao tác thay đổi dữ liệu trong phòng đều đi qua đây (trọng tài). */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const userId = await requireUser(req);
    const { code } = await ctx.params;
    return json(await runAction(code, userId, await readJson(req)));
  });
}
