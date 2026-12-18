import type { GameRules } from "../engine";
import type { Mode } from "../types";
import { fortuneRules } from "./fortune";
import { scoreRules } from "./score";
import { wheelRules } from "./wheel";

/** Danh sách các trò chơi online. Thêm trò mới: viết GameRules rồi thêm vào đây. */
export const GAMES: Record<Mode, GameRules> = {
  score: scoreRules as GameRules,
  wheel: wheelRules as GameRules,
  fortune: fortuneRules as GameRules,
};
