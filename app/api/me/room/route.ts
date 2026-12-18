import { handle, json, myRoom, requireUser } from "@/lib/online/server";

/** Phòng máy này đang ở, để mở lại trang thì tự quay về. */
export async function GET(req: Request) {
  return handle(async () => json({ room: await myRoom(await requireUser(req)) }));
}
