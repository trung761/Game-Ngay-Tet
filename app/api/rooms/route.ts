import { createRoom, handle, json, requireUser, readJson } from "@/lib/online/server";

/** Tạo phòng online. */
export async function POST(req: Request) {
  return handle(async () => {
    const userId = await requireUser(req);
    return json(await createRoom(userId, await readJson(req)));
  });
}
