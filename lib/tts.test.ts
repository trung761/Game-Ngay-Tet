import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./supabase/admin", () => ({ SERVER_ONLINE_ENABLED: false, supabaseAdmin: () => null }));

const { ttsText } = await import("./tts-server");
const { fortuneAudioUrl, lixiAudioUrl, cleanName } = await import("./tts-voices");
const { chosenCloudVoice } = await import("./speech");
const { ALL_WISHES, wishIndex } = await import("./lixi-money");

const q = (url: string | null) => new URL(url!, "http://x").searchParams;

describe("giọng Viettel: máy chủ chỉ đọc nội dung có sẵn", () => {
  it("đọc quẻ có sẵn kèm tên", () => {
    const { text, voice } = ttsText(q(fortuneAudioUrl("q63", "A", "hcm-diemmy")));
    expect(voice).toBe("hcm-diemmy");
    expect(text).toMatch(/^Quẻ của A\./);
    expect(text).toContain("Thượng thượng cát");
    expect(text.length).toBeLessThan(2500);
  });
  it("mọi quẻ có sẵn đều đọc được và không quá dài", async () => {
    const { FORTUNES } = await import("./fortunes-data");
    for (const f of FORTUNES) expect(ttsText(q(fortuneAudioUrl(f.id, "Người chơi số 1", "hn-quynhanh"))).text.length).toBeLessThan(2500);
  });
  it("đọc lời chúc lì xì theo số thứ tự", () => {
    const w = ALL_WISHES[3];
    const { text } = ttsText(q(lixiAudioUrl(50000, wishIndex(w), "B", "hue-maingoc")));
    expect(text).toBe(`B nhận được 50 nghìn đồng! ${w}`);
  });
  it("chặn chữ tuỳ ý, quẻ nội bộ, giọng lạ, mệnh giá lạ", () => {
    expect(fortuneAudioUrl("c-123", "A", "hcm-diemmy")).toBeNull();
    expect(() => ttsText(new URLSearchParams({ k: "f", id: "c-1", v: "hcm-diemmy" }))).toThrow();
    expect(() => ttsText(new URLSearchParams({ k: "t", text: "đọc gì cũng được", v: "hcm-diemmy" }))).toThrow();
    expect(() => ttsText(new URLSearchParams({ k: "f", id: "q1", v: "evil" }))).toThrow();
    expect(() => ttsText(new URLSearchParams({ k: "f", id: "q999", v: "hcm-diemmy" }))).toThrow();
    expect(() => ttsText(new URLSearchParams({ k: "l", a: "5", w: "0", v: "hcm-diemmy" }))).toThrow();
    expect(() => ttsText(new URLSearchParams({ k: "l", a: "50000", w: "9999", v: "hcm-diemmy" }))).toThrow();
    expect(() => ttsText(new URLSearchParams({ k: "f", id: "q1", v: "hcm-diemmy", n: "x".repeat(100) }))).toThrow();
  });
  it("tên bị cắt 20 ký tự, bỏ ký tự lạ", () => {
    expect(cleanName("  <b>Anh   Ba</b>\u0000 ")).toBe("bAnh Ba/b");
    expect(cleanName("x".repeat(30))).toHaveLength(20);
  });
});

describe("chọn giọng", () => {
  it("chưa chọn mà có Viettel thì mặc định giọng miền Nam; chọn giọng máy thì không dùng Viettel", () => {
    expect(chosenCloudVoice(null, true)).toBe("hcm-diemmy");
    expect(chosenCloudVoice(null, false)).toBeNull();
    expect(chosenCloudVoice("viettel:hn-quynhanh", true)).toBe("hn-quynhanh");
    expect(chosenCloudVoice("viettel:hn-quynhanh", false)).toBeNull();
    expect(chosenCloudVoice("Microsoft HoaiMy Online", true)).toBeNull();
  });
});
