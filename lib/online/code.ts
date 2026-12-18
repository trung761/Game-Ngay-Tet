/** Ký tự dùng cho mã phòng: bỏ 0/O, 1/I/L cho khỏi nhầm. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 5;

export function makeRoomCode(randomIndex: (n: number) => number): string {
  let s = "";
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[randomIndex(CODE_ALPHABET.length)];
  return s;
}

/** Chuẩn hoá mã người dùng gõ: viết hoa, bỏ khoảng trắng và dấu. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
}

export function isValidCode(code: string): boolean {
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));
}

export function roomPath(code: string): string {
  return `/p/${code}`;
}
