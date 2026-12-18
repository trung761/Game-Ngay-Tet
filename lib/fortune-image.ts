import type { Fortune } from "./fortune-types";

const FONT = `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
const SERIF = `"Times New Roman", "Noto Serif", Georgia, serif`;
const GOLD = "#fcd34d";
const CREAM = "#fff7e0";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Vẽ chữ xuống dòng, trả về toạ độ y sau đoạn chữ. */
function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = "left",
): number {
  ctx.textAlign = align;
  for (const l of wrap(ctx, text, maxWidth)) {
    ctx.fillText(l, x, y);
    y += lineHeight;
  }
  return y;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function redBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#b91c1c");
  g.addColorStop(1, "#7f1d1d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // hoa văn chấm vàng mờ
  ctx.fillStyle = "rgba(252, 211, 77, 0.08)";
  for (let y = 30; y < h; y += 60) for (let x = (y / 60) % 2 ? 30 : 60; x < w; x += 60) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** Ảnh quẻ cỡ story 1080×1920. */
export function renderStory(f: Fortune, name: string): HTMLCanvasElement {
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  redBackground(ctx, W, H);

  ctx.fillStyle = GOLD;
  ctx.font = `700 44px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("🎋 BỐC THĂM ĐẦU NĂM 🎋", W / 2, 150);
  ctx.font = `600 52px ${FONT}`;
  ctx.fillStyle = CREAM;
  drawText(ctx, `Quẻ của ${name}`, W / 2, 230, W - 160, 62, "center");

  // tờ giấy
  const px = 90;
  const py = 300;
  const pw = W - 180;
  const ph = 1440;
  ctx.fillStyle = "#fef3c7";
  roundRect(ctx, px, py, pw, ph, 36);
  ctx.fill();
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 8;
  roundRect(ctx, px + 20, py + 20, pw - 40, ph - 40, 24);
  ctx.stroke();

  let y = py + 130;
  ctx.fillStyle = "#b91c1c";
  ctx.font = `900 84px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.fillText(f.rank.toUpperCase(), W / 2, y);
  y += 90;
  ctx.fillStyle = "#7c2d12";
  ctx.font = `700 60px ${SERIF}`;
  y = drawText(ctx, f.title, W / 2, y, pw - 120, 72, "center");
  y += 40;

  ctx.fillStyle = "#1c1917";
  ctx.font = `italic 500 56px ${SERIF}`;
  y = drawText(ctx, f.verse[0], W / 2, y, pw - 100, 74, "center");
  y = drawText(ctx, f.verse[1], W / 2, y, pw - 80, 74, "center");
  y += 40;

  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 120, y);
  ctx.lineTo(px + pw - 120, y);
  ctx.stroke();
  y += 70;

  ctx.fillStyle = "#44403c";
  ctx.font = `500 44px ${FONT}`;
  y = drawText(ctx, f.meaning, px + 80, y, pw - 160, 62);
  y += 50;

  const rows: [string, { text: string; stars: number }][] = [
    ["💰 Tiền", f.money],
    ["💕 Tình", f.love],
    ["💼 Việc", f.work],
  ];
  for (const [label, v] of rows) {
    ctx.fillStyle = "#7c2d12";
    ctx.font = `700 44px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(label, px + 80, y);
    ctx.fillStyle = "#d97706";
    ctx.fillText(stars(v.stars), px + 320, y);
    y += 58;
    ctx.fillStyle = "#44403c";
    ctx.font = `400 40px ${FONT}`;
    y = drawText(ctx, v.text, px + 80, y, pw - 160, 54);
    y += 30;
  }

  ctx.fillStyle = "#7c2d12";
  ctx.font = `600 42px ${FONT}`;
  y += 20;
  y = drawText(ctx, `🔢 Số ${f.luckyNumber}  ·  🎨 ${f.luckyColor}`, px + 80, y, pw - 160, 60);
  y = drawText(ctx, `🍜 ${f.luckyFood}`, px + 80, y, pw - 160, 60);
  ctx.fillStyle = "#b91c1c";
  drawText(ctx, `🚫 ${f.taboo}`, px + 80, y + 10, pw - 160, 60);

  ctx.fillStyle = GOLD;
  ctx.font = `600 36px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("Chúc mừng năm mới · An khang thịnh vượng", W / 2, H - 100);
  return c;
}

export type CollageItem = { name: string; color: string; fortune: Fortune };

/** Ảnh ghép quẻ của cả nhóm, rộng 1080, cao tuỳ số người. */
export function renderCollage(items: CollageItem[], title = "Quẻ đầu năm của cả nhóm"): HTMLCanvasElement {
  const W = 1080;
  const cols = 2;
  const cw = 480;
  const ch = 560;
  const gap = 40;
  const top = 220;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const H = top + rows * (ch + gap) + 100;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  redBackground(ctx, W, H);

  ctx.fillStyle = GOLD;
  ctx.font = `800 60px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("🎋 " + title, W / 2, 120);
  ctx.fillStyle = CREAM;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(new Date().toLocaleDateString("vi-VN"), W / 2, 175);

  items.forEach((it, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gap + col * (cw + gap);
    const y = top + row * (ch + gap);
    ctx.fillStyle = "#fef3c7";
    roundRect(ctx, x, y, cw, ch, 28);
    ctx.fill();
    ctx.fillStyle = it.color;
    roundRect(ctx, x, y, cw, 90, 28);
    ctx.fill();
    ctx.fillRect(x, y + 60, cw, 30);
    ctx.fillStyle = "#fff";
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(it.name.length > 16 ? it.name.slice(0, 15) + "…" : it.name, x + cw / 2, y + 62);

    let yy = y + 160;
    ctx.fillStyle = "#b91c1c";
    ctx.font = `900 46px ${SERIF}`;
    ctx.fillText(it.fortune.rank, x + cw / 2, yy);
    yy += 60;
    ctx.fillStyle = "#7c2d12";
    ctx.font = `700 36px ${SERIF}`;
    yy = drawText(ctx, it.fortune.title, x + cw / 2, yy, cw - 50, 44, "center");
    yy += 14;
    ctx.fillStyle = "#1c1917";
    ctx.font = `italic 30px ${SERIF}`;
    yy = drawText(ctx, it.fortune.verse[0], x + cw / 2, yy, cw - 50, 40, "center");
    yy = drawText(ctx, it.fortune.verse[1], x + cw / 2, yy, cw - 50, 40, "center");
    ctx.fillStyle = "#7c2d12";
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(`🔢 ${it.fortune.luckyNumber} · 🎨 ${it.fortune.luckyColor}`, x + cw / 2, y + ch - 36);
  });

  ctx.fillStyle = GOLD;
  ctx.font = `600 32px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("Chúc mừng năm mới!", W / 2, H - 45);
  return c;
}

export function canvasToBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Không tạo được ảnh"))), "image/png"));
}
