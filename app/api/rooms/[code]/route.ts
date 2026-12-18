import { getRoom, handle, json, requireUser } from "@/lib/online/server";

/** Đọc lại toàn bộ trạng thái phòng. */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const userId = await requireUser(req);
    const { code } = await ctx.params;
    return json(await getRoom(code, userId));
  });
}
