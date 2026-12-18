import type { Player } from "@/lib/types";

export function ColorDot({ color, size = 12 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ backgroundColor: color, width: size, height: size }} />;
}

export function PlayerName({ player, className = "" }: { player: Player; className?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <ColorDot color={player.color} />
      <span className="truncate">{player.name}</span>
    </span>
  );
}

export function pointsClass(n: number): string {
  if (n > 0) return "text-green-700";
  if (n < 0) return "text-red-700";
  return "text-slate-500";
}
