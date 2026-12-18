import { OnlineRoom } from "@/components/online/OnlineRoom";
import { normalizeCode } from "@/lib/online/code";

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <OnlineRoom code={normalizeCode(code)} />;
}
