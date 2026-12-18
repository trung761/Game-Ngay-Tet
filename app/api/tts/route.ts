import { TTS_ENABLED, TtsError, checkLimits, clientIp, synthesize, ttsText } from "@/lib/tts-server";

export const maxDuration = 30;

const noStore = { "Cache-Control": "no-store" };

/**
 * GET /api/tts            → { enabled }: máy chủ có giọng Viettel không.
 * GET /api/tts?k=f&id=…   → file MP3 đọc quẻ / lời chúc. Cùng tham số thì CDN phát lại bản cũ, không tốn ký tự.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (!params.has("k")) return Response.json({ enabled: TTS_ENABLED }, { headers: noStore });
  if (!TTS_ENABLED) return Response.json({ error: "Chưa cài giọng Viettel" }, { status: 503, headers: noStore });
  try {
    const { text, voice } = ttsText(params);
    await checkLimits(clientIp(req));
    const audio = await synthesize(text, voice);
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audio.byteLength),
        // Nội dung chỉ phụ thuộc tham số trên URL nên lưu lâu được.
        "Cache-Control": "public, max-age=604800, s-maxage=31536000, immutable",
      },
    });
  } catch (e) {
    if (e instanceof TtsError) return Response.json({ error: e.message }, { status: e.status, headers: noStore });
    console.error("TTS lỗi máy chủ", e instanceof Error ? e.message : e);
    return Response.json({ error: "Lỗi máy chủ" }, { status: 500, headers: noStore });
  }
}
