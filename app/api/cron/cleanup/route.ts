import { cleanup, handle, json } from "@/lib/online/server";

/** Vercel Cron gọi mỗi ngày để xoá phòng quá hạn (xem vercel.json). */
export async function GET(req: Request) {
  return handle(async () => {
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "Không có quyền" }, 401);
    return json({ deleted: await cleanup() });
  });
}
