import { handle, json, readJson, reclaimSeat, requireUser } from "@/lib/online/server";

/** Nhập mã giữ chỗ để lấy lại chỗ cũ trong phòng (đổi máy, đổi trình duyệt). */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const userId = await requireUser(req);
    const { code } = await ctx.params;
    return json(await reclaimSeat(code, userId, await readJson(req)));
  });
}
