import { handle, json, newSeatKey, requireUser } from "@/lib/online/server";

/** Tạo mã giữ chỗ mới cho người đang ở trong phòng. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const userId = await requireUser(req);
    const { code } = await ctx.params;
    return json(await newSeatKey(code, userId));
  });
}
