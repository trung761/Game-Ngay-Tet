"use client";

import { useMemo, useState } from "react";
import type { ImpactType, Player, Round, RoundImpact } from "@/lib/types";
import { computeRoundScores, formatPoints, validateRound } from "@/lib/scoring";
import { newId } from "@/lib/id";
import { ColorDot, pointsClass } from "./PlayerChip";

type Mode = "tap" | "pick";

export function RoundEditor({
  players,
  rankPoints,
  impactTypes,
  initial,
  onSave,
  onCancel,
  saveLabel = "Lưu ván",
  inModal = false,
}: {
  players: Player[];
  rankPoints: number[];
  impactTypes: ImpactType[];
  initial?: Round;
  onSave: (round: Round) => void;
  onCancel?: () => void;
  saveLabel?: string;
  inModal?: boolean;
}) {
  const n = players.length;
  const [mode, setMode] = useState<Mode>("tap");
  const [ranks, setRanks] = useState<Record<string, number | null>>(() => ({ ...(initial?.ranks ?? {}) }));
  const [impacts, setImpacts] = useState<RoundImpact[]>(() => initial?.impacts.map((i) => ({ ...i })) ?? []);
  const [touched, setTouched] = useState(false);

  // Sửa ván cũ thì giữ bảng điểm của ván đó; ván mới dùng luật hiện tại.
  const points = initial?.rankPoints.length === n ? initial.rankPoints : rankPoints;

  const takenBy = useMemo(() => {
    const m = new Map<number, string>();
    for (const p of players) {
      const r = ranks[p.id];
      if (r) m.set(r, p.id);
    }
    return m;
  }, [ranks, players]);

  const errors = validateRound(players, { ranks, impacts });
  const preview = computeRoundScores(players, {
    ranks: Object.fromEntries(Object.entries(ranks).filter(([, v]) => v != null)) as Record<string, number>,
    rankPoints: points,
    impacts,
  });

  function tapPlayer(id: string) {
    setTouched(true);
    setRanks((prev) => {
      if (prev[id]) return { ...prev, [id]: null };
      const used = new Set(Object.values(prev).filter(Boolean));
      let r = 1;
      while (used.has(r) && r <= n) r++;
      if (r > n) return prev;
      return { ...prev, [id]: r };
    });
  }

  function pickRank(id: string, r: number) {
    setTouched(true);
    setRanks((prev) => {
      if (prev[id] === r) return { ...prev, [id]: null };
      const holder = Object.entries(prev).find(([pid, v]) => v === r && pid !== id);
      if (holder) return prev; // hạng đã có người giữ
      return { ...prev, [id]: r };
    });
  }

  function reset() {
    setRanks({});
    setImpacts([]);
    setTouched(false);
  }

  function addImpact() {
    setTouched(true);
    const t = impactTypes[0];
    setImpacts((prev) => [
      ...prev,
      { id: newId(), typeId: t?.id ?? null, name: t?.name ?? "", points: t?.points ?? 0, gainerId: null, loserId: null },
    ]);
  }

  function updateImpact(id: string, patch: Partial<RoundImpact>) {
    setImpacts((prev) =>
      prev.map((imp) => {
        if (imp.id !== id) return imp;
        const next = { ...imp, ...patch };
        if (next.gainerId && next.gainerId === next.loserId) {
          // chọn người được cộng trùng người bị trừ thì bỏ người bị trừ
          if (patch.gainerId) next.loserId = null;
          else next.gainerId = null;
        }
        return next;
      }),
    );
  }

  function save() {
    if (errors.length) {
      setTouched(true);
      return;
    }
    onSave({
      id: initial?.id ?? newId(),
      createdAt: initial?.createdAt ?? Date.now(),
      ranks: Object.fromEntries(players.map((p) => [p.id, ranks[p.id] as number])),
      rankPoints: [...points],
      impacts,
    });
    if (!initial) reset();
  }

  const remaining = n - takenBy.size;

  return (
    <div className="flex flex-col gap-4">
      {/* Chọn hạng */}
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold">1. Hạng trong ván</h3>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm">
            {(
              [
                ["tap", "Theo thứ tự"],
                ["pick", "Chọn hạng"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 ${mode === m ? "bg-white font-semibold shadow-sm" : "text-slate-600"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {mode === "tap" && (
          <p className="mb-2 text-sm text-slate-500">
            {remaining > 0
              ? `Bấm tên theo thứ tự về đích. Người bấm tiếp theo nhận hạng ${nextFree(takenBy, n)}. Bấm lại để bỏ.`
              : "Đã đủ hạng. Bấm vào một người để bỏ hạng."}
          </p>
        )}

        {mode === "tap" ? (
          <div className="grid grid-cols-2 gap-2">
            {players.map((p) => {
              const r = ranks[p.id];
              return (
                <button
                  key={p.id}
                  onClick={() => tapPlayer(p.id)}
                  className={`relative flex min-h-[60px] items-center gap-2 overflow-hidden rounded-xl border-2 px-3 py-2 text-left transition ${
                    r ? "bg-white" : "border-dashed border-slate-300 bg-slate-50"
                  }`}
                  style={r ? { borderColor: p.color } : undefined}
                >
                  <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: p.color }} />
                  <span className="min-w-0 flex-1 pl-1">
                    <span className="block truncate font-semibold">{p.name}</span>
                    {r ? (
                      <span className={`text-sm ${pointsClass(preview[p.id])}`}>{formatPoints(preview[p.id])}</span>
                    ) : (
                      <span className="text-sm text-slate-400">chưa có hạng</span>
                    )}
                  </span>
                  {r ? (
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
                      style={{ backgroundColor: p.color }}
                    >
                      {r}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {players.map((p) => {
              const mine = ranks[p.id];
              return (
                <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-2" style={{ borderLeft: `6px solid ${p.color}` }}>
                  <div className="mb-1.5 flex items-center justify-between px-1">
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className={`text-sm ${mine ? pointsClass(preview[p.id]) : "text-slate-400"}`}>
                      {mine ? `Hạng ${mine} · ${formatPoints(preview[p.id])}` : "chưa có hạng"}
                    </span>
                  </div>
                  <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(n, 5)}, minmax(0, 1fr))` }}>
                    {Array.from({ length: n }, (_, i) => i + 1).map((r) => {
                      const holder = takenBy.get(r);
                      const isMine = mine === r;
                      const lockedBy = holder && holder !== p.id ? players.find((q) => q.id === holder) : undefined;
                      return (
                        <button
                          key={r}
                          disabled={!!lockedBy}
                          onClick={() => pickRank(p.id, r)}
                          aria-label={lockedBy ? `Hạng ${r} (${lockedBy.name} đã chọn)` : `Hạng ${r}`}
                          className={`h-11 rounded-lg text-base font-semibold ${
                            isMine ? "text-white" : lockedBy ? "bg-slate-100 text-slate-300 line-through" : "bg-slate-100 text-slate-800 active:bg-slate-200"
                          }`}
                          style={isMine ? { backgroundColor: p.color } : undefined}
                        >
                          {r}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Tác động */}
      <section>
        <h3 className="mb-2 font-semibold">2. Tác động <span className="font-normal text-slate-500">(không bắt buộc)</span></h3>
        <div className="flex flex-col gap-2">
          {impacts.map((imp, idx) => {
            const options = impactTypes.some((t) => t.id === imp.typeId) || !imp.typeId
              ? impactTypes
              : [...impactTypes, { id: imp.typeId, name: `${imp.name} (đã xoá khỏi luật)`, points: imp.points }];
            return (
              <div key={imp.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-500">Tác động {idx + 1}</span>
                  <button
                    onClick={() => setImpacts((prev) => prev.filter((x) => x.id !== imp.id))}
                    className="h-9 rounded-lg px-3 text-sm text-red-600 active:bg-red-50"
                  >
                    Xoá
                  </button>
                </div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {options.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => updateImpact(imp.id, { typeId: t.id, name: t.name, points: t.points })}
                      className={`min-h-[40px] rounded-lg border px-3 text-sm ${
                        imp.typeId === t.id ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white"
                      }`}
                    >
                      {t.name} · {t.points}
                    </button>
                  ))}
                </div>
                <PlayerPicker
                  label={`Được cộng${imp.typeId ? ` +${imp.points}` : ""}`}
                  tone="green"
                  players={players}
                  value={imp.gainerId}
                  disabledId={imp.loserId}
                  onChange={(id) => updateImpact(imp.id, { gainerId: id })}
                />
                <PlayerPicker
                  label={`Bị trừ${imp.typeId ? ` −${imp.points}` : ""}`}
                  tone="red"
                  players={players}
                  value={imp.loserId}
                  disabledId={imp.gainerId}
                  onChange={(id) => updateImpact(imp.id, { loserId: id })}
                />
              </div>
            );
          })}
          {impactTypes.length === 0 && impacts.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có loại tác động. Thêm ở màn Luật.</p>
          ) : (
            <button
              onClick={addImpact}
              disabled={impactTypes.length === 0}
              className="h-12 rounded-xl border-2 border-dashed border-slate-300 font-semibold text-slate-600 active:bg-slate-100 disabled:opacity-40"
            >
              + Thêm tác động
            </button>
          )}
        </div>
      </section>

      {/* Lỗi + nút lưu */}
      <div className={`sticky ${inModal ? "bottom-0" : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"} z-10 -mx-1 rounded-2xl bg-white/95 p-2 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur`}>
        {errors.length > 0 && touched && (
          <ul className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {errors.map((e) => (
              <li key={e}>• {e}</li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          {onCancel ? (
            <button onClick={onCancel} className="h-14 rounded-xl bg-slate-100 px-4 font-semibold active:bg-slate-200">
              Huỷ
            </button>
          ) : null}
          <button onClick={reset} className="h-14 rounded-xl bg-slate-100 px-4 font-semibold active:bg-slate-200">
            Làm lại
          </button>
          <button
            onClick={save}
            disabled={errors.length > 0}
            className="h-14 flex-1 rounded-xl bg-blue-600 text-lg font-bold text-white active:bg-blue-700 disabled:bg-slate-300"
          >
            {saveLabel}
          </button>
        </div>
        {errors.length > 0 && !touched && <p className="mt-1.5 text-center text-xs text-slate-500">{errors[0]}</p>}
      </div>
    </div>
  );
}

function nextFree(taken: Map<number, string>, n: number): number {
  for (let r = 1; r <= n; r++) if (!taken.has(r)) return r;
  return n;
}

function PlayerPicker({
  label,
  tone,
  players,
  value,
  disabledId,
  onChange,
}: {
  label: string;
  tone: "green" | "red";
  players: Player[];
  value: string | null;
  disabledId: string | null;
  onChange: (id: string | null) => void;
}) {
  return (
    <div className="mb-2">
      <div className={`mb-1 text-sm font-semibold ${tone === "green" ? "text-green-700" : "text-red-700"}`}>{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {players.map((p) => {
          const selected = value === p.id;
          const disabled = disabledId === p.id;
          return (
            <button
              key={p.id}
              disabled={disabled}
              onClick={() => onChange(selected ? null : p.id)}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-full border-2 px-3 text-sm disabled:opacity-30 ${
                selected ? "font-semibold text-white" : "bg-white"
              }`}
              style={{ borderColor: p.color, backgroundColor: selected ? p.color : undefined }}
            >
              {!selected && <ColorDot color={p.color} size={10} />}
              {p.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
