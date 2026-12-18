"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { AppState, ImpactType, Player } from "@/lib/types";
import {
  MAX_IMPACT_TYPES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  defaultRankPoints,
  formatPoints,
  sum,
  validatePlayerNames,
  validateRankPoints,
} from "@/lib/scoring";
import { pickColor } from "@/lib/colors";
import { newId } from "@/lib/id";
import { MAX_GUIDE_LENGTH } from "@/lib/storage";
import { ClearDialog } from "./Modal";

export type SetupData = Pick<AppState, "gameName" | "guide" | "players" | "rankPoints" | "impactTypes">;

type ImpactDraft = { id: string; name: string; points: string };

const inputCls =
  "h-12 min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200";

export function SetupScreen({
  state,
  onSave,
}: {
  state: AppState;
  onSave: (data: SetupData, opts: { clearRounds: boolean; saveHistory: boolean }) => void;
}) {
  const [gameName, setGameName] = useState(state.gameName);
  const [guide, setGuide] = useState(state.guide);
  const [players, setPlayers] = useState<Player[]>(() => state.players.map((p) => ({ ...p })));
  const [rankPts, setRankPts] = useState<string[]>(() => state.rankPoints.map(String));
  const [impacts, setImpacts] = useState<ImpactDraft[]>(() =>
    state.impactTypes.map((t) => ({ id: t.id, name: t.name, points: String(t.points) })),
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const n = players.length;

  function setPlayersAndPoints(next: Player[]) {
    setPlayers(next);
    if (next.length !== players.length) setRankPts(defaultRankPoints(next.length).map(String));
  }

  function addPlayer() {
    if (n >= MAX_PLAYERS) return;
    const next = [...players, { id: newId(), name: "", color: pickColor(players.map((p) => p.color)) }];
    setPlayersAndPoints(next);
    window.setTimeout(() => {
      const inputs = listRef.current?.querySelectorAll("input");
      (inputs?.[inputs.length - 1] as HTMLInputElement | undefined)?.focus();
    }, 0);
  }

  // ----- Kéo để đổi thứ tự (pointer events, chạy trên cả cảm ứng và chuột) -----
  function onDragStart(e: ReactPointerEvent<HTMLElement>, id: string) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(id);
  }
  function onDragMove(e: ReactPointerEvent<HTMLElement>) {
    if (!draggingId || !listRef.current) return;
    const rows = Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-row]"));
    let target = 0;
    for (const row of rows) {
      if (row.dataset.row === draggingId) continue;
      const r = row.getBoundingClientRect();
      if (r.top + r.height / 2 < e.clientY) target++;
    }
    const from = players.findIndex((p) => p.id === draggingId);
    if (from === -1 || from === target) return;
    const next = [...players];
    const [moved] = next.splice(from, 1);
    next.splice(target, 0, moved);
    setPlayers(next);
  }
  function onDragEnd() {
    setDraggingId(null);
  }

  // ----- Kiểm tra -----
  const nameErrors = validatePlayerNames(players.map((p) => p.name));
  const parsedPts = rankPts.map((s) => (s.trim() === "" || s.trim() === "-" ? NaN : Number(s)));
  const ptsErrors = n >= MIN_PLAYERS ? validateRankPoints(parsedPts, n) : [];
  const ptsTotal = parsedPts.every(Number.isFinite) ? sum(parsedPts) : NaN;
  const impactErrors: string[] = [];
  impacts.forEach((t, i) => {
    if (!t.name.trim()) impactErrors.push(`Tác động ${i + 1}: chưa có tên`);
    const v = Number(t.points);
    if (!t.points.trim() || !Number.isInteger(v) || v <= 0) impactErrors.push(`Tác động ${i + 1}: điểm phải là số nguyên dương`);
  });
  const gameErrors = gameName.trim() ? [] : ["Chưa nhập tên trò chơi"];
  const errors = [...gameErrors, ...nameErrors, ...ptsErrors, ...impactErrors];

  const oldIds = state.players.map((p) => p.id).sort().join("|");
  const newIds = players.map((p) => p.id).sort().join("|");
  const playersChanged = oldIds !== newIds;
  const needsConfirm = playersChanged && state.rounds.length > 0;

  const data: SetupData = {
    gameName: gameName.trim(),
    guide: guide.trim(),
    players: players.map((p) => ({ ...p, name: p.name.trim() })),
    rankPoints: parsedPts,
    impactTypes: impacts.map<ImpactType>((t) => ({ id: t.id, name: t.name.trim(), points: Number(t.points) })),
  };

  const dirty = JSON.stringify(data) !== JSON.stringify({
    gameName: state.gameName,
    guide: state.guide,
    players: state.players,
    rankPoints: state.rankPoints,
    impactTypes: state.impactTypes,
  });

  function save() {
    if (errors.length) return;
    if (needsConfirm) setConfirmOpen(true);
    else onSave(data, { clearRounds: playersChanged, saveHistory: false });
  }

  const rankChangedWithRounds =
    !playersChanged && state.rounds.length > 0 && parsedPts.join(",") !== state.rankPoints.join(",");

  return (
    <div className="flex flex-col gap-5">
      {/* Tên trò chơi */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <label className="mb-1.5 block font-semibold" htmlFor="game-name">
          Tên trò chơi
        </label>
        <input id="game-name" className={`${inputCls} w-full`} value={gameName} maxLength={40} onChange={(e) => setGameName(e.target.value)} placeholder="Ví dụ: ABC" />
      </section>

      {/* Hướng dẫn */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-1 flex items-baseline justify-between">
          <label className="font-semibold" htmlFor="guide">
            Hướng dẫn / luật chơi
          </label>
          <span className="text-xs text-slate-400">
            {guide.length}/{MAX_GUIDE_LENGTH}
          </span>
        </div>
        <p className="mb-2 text-sm text-slate-500">
          Mỗi nơi chơi một kiểu. Ghi lại cách chơi của nhóm để mọi người thống nhất trước khi bắt đầu.
        </p>
        <textarea
          id="guide"
          rows={5}
          maxLength={MAX_GUIDE_LENGTH}
          value={guide}
          onChange={(e) => setGuide(e.target.value)}
          placeholder={"Ví dụ:\n- Ai về đích trước được hạng cao hơn.\n- Tác động A: khi chặn được người khác.\n- Người thua ván trước chia bài ván sau."}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base leading-relaxed outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        />
      </section>

      {/* Người chơi */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">Người chơi ({n})</h2>
          <span className="text-xs text-slate-500">
            {MIN_PLAYERS}–{MAX_PLAYERS} người · giữ ⠿ để kéo
          </span>
        </div>
        <div ref={listRef} className="flex flex-col gap-2">
          {players.map((p, i) => (
            <div
              key={p.id}
              data-row={p.id}
              className={`flex items-center gap-2 rounded-xl ${draggingId === p.id ? "bg-blue-50 shadow-lg ring-2 ring-blue-300" : ""}`}
            >
              <button
                aria-label={`Kéo để đổi thứ tự ${p.name}`}
                className="flex h-12 w-9 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg text-xl text-slate-400 active:cursor-grabbing"
                onPointerDown={(e) => onDragStart(e, p.id)}
                onPointerMove={onDragMove}
                onPointerUp={onDragEnd}
                onPointerCancel={onDragEnd}
              >
                ⠿
              </button>
              <span className="h-8 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
              <input
                className={`${inputCls} flex-1`}
                value={p.name}
                maxLength={20}
                placeholder={`Người ${i + 1}`}
                onChange={(e) => setPlayers(players.map((q) => (q.id === p.id ? { ...q, name: e.target.value } : q)))}
              />
              <button
                aria-label={`Xoá ${p.name}`}
                onClick={() => setPlayersAndPoints(players.filter((q) => q.id !== p.id))}
                className="h-12 w-12 shrink-0 rounded-xl text-xl text-red-500 active:bg-red-50"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        {n < MAX_PLAYERS && (
          <button onClick={addPlayer} className="mt-2 h-12 w-full rounded-xl border-2 border-dashed border-slate-300 font-semibold text-slate-600 active:bg-slate-100">
            + Thêm người chơi
          </button>
        )}
        {nameErrors.length > 0 && <ErrorList errors={nameErrors} />}
        {playersChanged && state.rounds.length > 0 && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            ⚠️ Đã đổi danh sách người chơi. Khi lưu, {state.rounds.length} ván cũ sẽ bị xoá.
          </p>
        )}
      </section>

      {/* Bảng điểm theo hạng */}
      {n >= MIN_PLAYERS && (
        <section className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Điểm theo hạng</h2>
            <button
              onClick={() => setRankPts(defaultRankPoints(n).map(String))}
              className="h-9 rounded-lg bg-slate-100 px-3 text-sm font-semibold active:bg-slate-200"
            >
              Về mặc định
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            {rankPts.map((v, i) => {
              const num = Number(v);
              return (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-16 shrink-0 font-medium">Hạng {i + 1}</span>
                  <button
                    aria-label="Đổi dấu"
                    onClick={() =>
                      setRankPts(rankPts.map((x, j) => (j === i ? (x.startsWith("-") ? x.slice(1) : x === "" || x === "0" ? x : `-${x}`) : x)))
                    }
                    className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 text-lg font-bold active:bg-slate-200"
                  >
                    ±
                  </button>
                  <input
                    className={`${inputCls} h-11 flex-1 text-right tabular-nums ${num > 0 ? "text-green-700" : num < 0 ? "text-red-700" : ""}`}
                    inputMode="numeric"
                    value={v}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d-]/g, "").replace(/(?!^)-/g, "");
                      setRankPts(rankPts.map((x, j) => (j === i ? cleaned : x)));
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div
            className={`mt-2 flex items-center justify-between rounded-lg px-3 py-2 font-semibold ${
              ptsTotal === 0 ? "bg-green-50 text-green-800" : "bg-red-100 text-red-700"
            }`}
          >
            <span>Tổng</span>
            <span className="tabular-nums">{Number.isFinite(ptsTotal) ? formatPoints(ptsTotal) : "?"}</span>
          </div>
          {ptsErrors.length > 0 && <ErrorList errors={ptsErrors} />}
          {rankChangedWithRounds && (
            <p className="mt-2 text-sm text-slate-500">Bảng điểm mới chỉ áp dụng cho các ván chơi sau khi lưu; ván cũ giữ nguyên điểm.</p>
          )}
        </section>
      )}

      {/* Tác động */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">Các loại tác động</h2>
          <span className="text-xs text-slate-500">
            {impacts.length}/{MAX_IMPACT_TYPES}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {impacts.map((t, i) => (
            <div key={t.id} className="flex items-center gap-2">
              <input
                className={`${inputCls} flex-1`}
                value={t.name}
                maxLength={30}
                placeholder={`Tác động ${i + 1}`}
                onChange={(e) => setImpacts(impacts.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))}
              />
              <input
                className={`${inputCls} w-20 shrink-0 text-right tabular-nums`}
                inputMode="numeric"
                value={t.points}
                aria-label="Số điểm"
                onChange={(e) =>
                  setImpacts(impacts.map((x) => (x.id === t.id ? { ...x, points: e.target.value.replace(/\D/g, "") } : x)))
                }
              />
              <button
                aria-label={`Xoá ${t.name}`}
                onClick={() => setImpacts(impacts.filter((x) => x.id !== t.id))}
                className="h-12 w-12 shrink-0 rounded-xl text-xl text-red-500 active:bg-red-50"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        {impacts.length < MAX_IMPACT_TYPES && (
          <button
            onClick={() => setImpacts([...impacts, { id: newId(), name: `Tác động ${impacts.length + 1}`, points: "5" }])}
            className="mt-2 h-12 w-full rounded-xl border-2 border-dashed border-slate-300 font-semibold text-slate-600 active:bg-slate-100"
          >
            + Thêm tác động
          </button>
        )}
        {impactErrors.length > 0 && <ErrorList errors={impactErrors} />}
      </section>

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 rounded-2xl bg-white/95 p-2 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
        {gameErrors.length > 0 && <ErrorList errors={gameErrors} />}
        <button
          onClick={save}
          disabled={errors.length > 0 || !dirty}
          className="h-14 w-full rounded-xl bg-blue-600 text-lg font-bold text-white active:bg-blue-700 disabled:bg-slate-300"
        >
          {dirty ? "Lưu thiết lập" : "Đã lưu"}
        </button>
      </div>

      <ClearDialog
        open={confirmOpen}
        title="Đổi người chơi?"
        message={`Đổi người chơi sẽ xoá ${state.rounds.length} ván đã chơi vì hạng cũ không còn đúng.`}
        hasRounds
        confirmLabel="Xoá ván"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={(saveHistory) => {
          setConfirmOpen(false);
          onSave(data, { clearRounds: true, saveHistory });
        }}
      />
    </div>
  );
}

function ErrorList({ errors }: { errors: string[] }) {
  return (
    <ul className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {errors.map((e) => (
        <li key={e}>• {e}</li>
      ))}
    </ul>
  );
}
