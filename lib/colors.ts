/** 10 màu dễ phân biệt, đủ cho tối đa 10 người. */
export const PLAYER_COLORS = [
  "#2563eb", // xanh dương
  "#ea580c", // cam
  "#9333ea", // tím
  "#0d9488", // xanh ngọc
  "#db2777", // hồng
  "#ca8a04", // vàng đậm
  "#4f46e5", // chàm
  "#65a30d", // xanh lá mạ
  "#b91c1c", // đỏ sẫm
  "#475569", // xám xanh
];

export function pickColor(used: string[]): string {
  return PLAYER_COLORS.find((c) => !used.includes(c)) ?? PLAYER_COLORS[used.length % PLAYER_COLORS.length];
}
