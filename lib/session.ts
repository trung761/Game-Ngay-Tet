import { computeStandings, formatPoints } from "./scoring";
import type { AppState, HistoryEntry } from "./types";
import { newId } from "./id";

export function makeHistoryEntry(state: AppState, now = Date.now()): HistoryEntry {
  const standings = computeStandings(state.players, state.rounds);
  return {
    id: newId(),
    savedAt: now,
    gameName: state.gameName,
    roundCount: state.rounds.length,
    results: standings.map((s) => ({ name: s.player.name, color: s.player.color, total: s.total, rank: s.rank })),
  };
}

export function withHistory(state: AppState): AppState {
  if (state.rounds.length === 0) return state;
  return { ...state, history: [makeHistoryEntry(state), ...state.history] };
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Đoạn chữ luật chơi: bảng điểm theo hạng, các tác động và hướng dẫn riêng của nhóm. */
export function buildRulesText(state: AppState): string {
  const lines = [`📖 Luật trò ${state.gameName} (${state.players.length} người)`];
  if (state.rankPoints.length) {
    lines.push("", "Điểm theo hạng:");
    state.rankPoints.forEach((p, i) => lines.push(`• Hạng ${i + 1}: ${formatPoints(p)}`));
  }
  if (state.impactTypes.length) {
    lines.push("", "Tác động (người được cộng bao nhiêu thì người bị trừ bấy nhiêu):");
    state.impactTypes.forEach((t) => lines.push(`• ${t.name}: ${t.points} điểm`));
  }
  if (state.guide.trim()) lines.push("", "Hướng dẫn:", state.guide.trim());
  return lines.join("\n");
}

const MEDALS = ["🥇", "🥈", "🥉"];

export function buildShareText(state: AppState, now = Date.now()): string {
  const standings = computeStandings(state.players, state.rounds);
  const lines = [`🎮 Trò ${state.gameName}: đã chơi ${state.rounds.length} ván`, `🕒 ${formatDateTime(now)}`, ""];
  for (const s of standings) {
    const r = s.rank;
    const tag = r == null ? "–" : r <= 3 ? `${MEDALS[r - 1]} Hạng ${r}` : `Hạng ${r}`;
    lines.push(`${tag}: ${s.player.name} ${formatPoints(s.total)} điểm`);
  }
  return lines.join("\n");
}
