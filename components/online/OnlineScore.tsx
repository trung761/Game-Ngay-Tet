"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AppState, ImpactType, Player, Round } from "@/lib/types";
import { computeRoundScores, computeStandings, defaultRankPoints, formatPoints, sum, validateRankPoints } from "@/lib/scoring";
import { buildShareText, formatDateTime, makeHistoryEntry } from "@/lib/session";
import { initialState, loadState, saveState } from "@/lib/storage";
import { newId } from "@/lib/id";
import { vibrate } from "@/lib/sound";
import type { OnlineRound, ScoreView } from "@/lib/online/types";
import { RoundEditor } from "../RoundEditor";
import { Modal } from "../Modal";
import { ColorDot, pointsClass } from "../PlayerChip";
import { personOf, type GameProps } from "./OnlineRoom";

const toRound = (r: OnlineRound): Round => ({ id: r.id, createdAt: r.createdAt, ranks: r.ranks, rankPoints: r.rankPoints, impacts: r.impacts });

export function OnlineScore({ api, room }: GameProps<ScoreView>) {
  const g = room.game;
  const amHost = room.hostId === room.me;
  const canEdit = amHost || g.anyoneCanEdit;
  const [editing, setEditing] = useState<OnlineRound | null>(null);
  const [deleting, setDeleting] = useState<OnlineRound | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const idle = useRef<number | undefined>(undefined);

  const players: Player[] = room.players.map((p) => ({ id: p.id, name: p.name, color: p.color }));
  const rounds = useMemo(() => g.rounds.map(toRound), [g.rounds]);

  // Bảng tổng gồm cả người đã rời nhưng còn điểm trong các ván cũ (để tổng vẫn bằng 0).
  const everyone: Player[] = useMemo(() => {
    const ids = new Set(players.map((p) => p.id));
    const extra: Player[] = [];
    for (const r of g.rounds)
      for (const id of Object.keys(r.ranks))
        if (!ids.has(id)) {
          ids.add(id);
          const p = personOf(room, id);
          extra.push({ id, name: r.names[id] ?? p.name, color: p.color });
        }
    return [...players, ...extra];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.players, g.rounds, room.former]);
  const standings = computeStandings(everyone, rounds);
  const leftIds = new Set(everyone.filter((p) => !players.some((q) => q.id === p.id)).map((p) => p.id));

  // Ai đang nhập ván (Presence).
  const typing = Object.entries(api.presence.activity)
    .filter(([id, a]) => id !== room.me && a === "typing")
    .map(([id]) => personOf(room, id).name);

  function markTyping() {
    api.setActivity("typing");
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => api.setActivity(null), 30_000);
  }
  useEffect(() => () => window.clearTimeout(idle.current), []);

  // Báo khi có ván mới do người khác nhập.
  const lastCount = useRef(g.rounds.length);
  useEffect(() => {
    if (g.rounds.length > lastCount.current) {
      const r = g.rounds[g.rounds.length - 1];
      if (r.createdBy !== room.me) {
        setFlash(`${personOf(room, r.createdBy).name} vừa nhập ván ${r.no}`);
        vibrate(30);
        window.setTimeout(() => setFlash(null), 2500);
      }
    }
    lastCount.current = g.rounds.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.rounds.length]);

  const impactsInput = (r: Round) => r.impacts.map((i) => ({ id: i.id, typeId: i.typeId ?? "", gainerId: i.gainerId ?? "", loserId: i.loserId ?? "" }));

  async function addRound(r: Round) {
    setBusy(true);
    try {
      await api.act("addRound", { ranks: r.ranks, impacts: impactsInput(r) });
      setEditorKey((k) => k + 1);
      api.setActivity(null);
      setFlash(`Đã lưu ván ${g.rounds.length + 1}`);
      window.setTimeout(() => setFlash(null), 2000);
    } catch {
      // Lỗi đã hiện ở thông báo; giữ nguyên ván đang nhập để sửa lại.
    } finally {
      setBusy(false);
    }
  }

  async function updateRound(r: Round) {
    if (!editing) return;
    const base = editing;
    setEditing(null);
    await api.act("updateRound", { id: base.id, baseUpdatedAt: base.updatedAt, ranks: r.ranks, impacts: impactsInput(r) }).catch(() => {});
  }

  function saveToLocalHistory() {
    const local = loadState();
    const fake: AppState = { ...initialState(), gameName: g.gameName, players: everyone, rounds };
    const entry = { ...makeHistoryEntry(fake), gameName: `${g.gameName} (phòng ${room.code})` };
    saveState({ ...local, history: [entry, ...local.history] });
  }

  const shareText = buildShareText({ ...initialState(), gameName: g.gameName, players: everyone, rounds });

  if (players.length < 2) {
    return (
      <div className="mt-8 flex flex-col items-center gap-3 text-center text-slate-600">
        <div className="text-5xl">⏳</div>
        <p>Chờ thêm người vào phòng (cần ít nhất 2 người).</p>
        <p className="text-sm">Bấm “Mời” ở trên để gửi mã hoặc mã QR.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h1 className="text-lg font-bold">
          Trò {g.gameName}: <span className="text-blue-600">đã chơi {g.rounds.length} ván</span>
        </h1>
      </div>

      {/* Bảng tổng: cập nhật ngay cho mọi máy */}
      <section className="grid grid-cols-2 gap-2">
        {standings.map(({ player, total, rank }) => (
          <div
            key={player.id}
            className={`relative overflow-hidden rounded-xl border px-3 py-2.5 pl-4 ${
              total > 0 ? "border-green-200 bg-green-50" : total < 0 ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"
            } ${leftIds.has(player.id) ? "opacity-60" : ""}`}
          >
            <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: player.color }} />
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-semibold">
                {player.name}
                {player.id === room.me && <span className="font-normal text-slate-500"> (bạn)</span>}
              </span>
              <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold text-slate-600">
                {rank == null ? "Hạng –" : `Hạng ${rank}`}
              </span>
            </div>
            <div className={`text-2xl font-bold tabular-nums ${pointsClass(total)}`}>{formatPoints(total)}</div>
            {leftIds.has(player.id) && <div className="text-xs text-slate-500">đã rời phòng</div>}
          </div>
        ))}
      </section>

      {flash && <div className="anim-rise-in rounded-xl bg-emerald-100 px-3 py-2 text-center font-semibold text-emerald-800">{flash}</div>}
      {typing.length > 0 && (
        <div className="rounded-xl bg-blue-50 px-3 py-2 text-center text-sm font-semibold text-blue-700">
          <span className="animate-pulse">✍️</span> {typing.join(", ")} đang nhập ván…
        </div>
      )}

      {/* Luật */}
      <details className="group rounded-2xl bg-white shadow-sm">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-3 font-semibold [&::-webkit-details-marker]:hidden">
          <span>📋 Luật của phòng</span>
          <span className="text-slate-400 transition group-open:rotate-180">▾</span>
        </summary>
        <div className="border-t border-slate-100 px-3 pb-3 pt-2 text-sm">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {g.rankPoints.map((p, i) => (
              <span key={i} className="rounded-lg bg-slate-100 px-2 py-1">
                Hạng {i + 1}: <b className={pointsClass(p)}>{formatPoints(p)}</b>
              </span>
            ))}
          </div>
          {g.impactTypes.length > 0 && (
            <ul className="mb-2 space-y-0.5 text-slate-600">
              {g.impactTypes.map((t) => (
                <li key={t.id}>
                  {t.name}: ±{t.points}
                </li>
              ))}
            </ul>
          )}
          <p className="text-slate-500">{g.anyoneCanEdit ? "Ai trong phòng cũng được nhập và sửa ván." : "Chỉ chủ phòng được nhập và sửa ván."}</p>
          {amHost && (
            <button onClick={() => setSettingsOpen(true)} className="mt-2 h-11 w-full rounded-xl bg-slate-100 font-semibold">
              ⚙️ Sửa luật phòng
            </button>
          )}
        </div>
      </details>

      {/* Nhập ván */}
      {canEdit ? (
        <section className="rounded-2xl bg-white p-3 shadow-sm" onPointerDown={markTyping} onFocusCapture={markTyping}>
          <h2 className="mb-2 text-lg font-bold">Nhập ván {g.rounds.length + 1}</h2>
          <RoundEditor
            key={`${editorKey}-${players.map((p) => p.id).join()}`}
            players={players}
            rankPoints={g.rankPoints}
            impactTypes={g.impactTypes}
            onSave={(r) => void addRound(r)}
            saveLabel={busy ? "Đang lưu…" : "Lưu ván"}
          />
        </section>
      ) : (
        <p className="rounded-2xl bg-white p-3 text-center text-sm text-slate-500 shadow-sm">Chủ phòng nhập ván, bảng điểm sẽ tự cập nhật ở đây.</p>
      )}

      {/* Các ván */}
      <section>
        <h2 className="mb-2 text-lg font-bold">Các ván đã chơi</h2>
        {g.rounds.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có ván nào.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {[...g.rounds].reverse().map((r) => {
              const ids = Object.keys(r.ranks).sort((a, b) => r.ranks[a] - r.ranks[b]);
              const ps: Player[] = ids.map((id) => ({ id, name: r.names[id] ?? personOf(room, id).name, color: personOf(room, id).color }));
              const sc = computeRoundScores(ps, toRound(r));
              return (
                <li key={r.id} className="rounded-xl bg-white p-3 shadow-sm">
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <b>Ván {r.no}</b>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(r.createdAt)} · {personOf(room, r.createdBy).name}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {ps.map((p) => (
                      <span key={p.id} className="flex items-center gap-1">
                        <ColorDot color={p.color} size={10} />
                        {r.ranks[p.id]}. {p.name} <b className={pointsClass(sc[p.id])}>{formatPoints(sc[p.id])}</b>
                      </span>
                    ))}
                  </div>
                  {r.impacts.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      {r.impacts.map((i) => `${i.name}: ${r.names[i.gainerId ?? ""] ?? "?"} +${i.points}, ${r.names[i.loserId ?? ""] ?? "?"} −${i.points}`).join(" · ")}
                    </p>
                  )}
                  {canEdit && (
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => setEditing(r)} className="h-9 flex-1 rounded-lg bg-slate-100 text-sm font-semibold">
                        ✏️ Sửa
                      </button>
                      <button onClick={() => setDeleting(r)} className="h-9 flex-1 rounded-lg bg-slate-100 text-sm font-semibold text-red-600">
                        🗑 Xoá
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setShareOpen(true)} className="h-12 rounded-xl bg-blue-600 font-semibold text-white">
          ↗ Chia sẻ kết quả
        </button>
        <button onClick={saveToLocalHistoryFlash} className="h-12 rounded-xl bg-slate-100 font-semibold">
          💾 Lưu vào máy này
        </button>
        {amHost && (
          <button onClick={() => setClearOpen(true)} disabled={!g.rounds.length} className="col-span-2 h-12 rounded-xl bg-slate-100 font-semibold text-red-600 disabled:opacity-40">
            Xoá hết ván
          </button>
        )}
      </div>

      <Modal open={!!editing} title={`Sửa ván ${editing?.no ?? ""}`} onClose={() => setEditing(null)} full>
        {editing && (
          <RoundEditor
            players={Object.keys(editing.ranks).map((id) => ({ id, name: editing.names[id] ?? personOf(room, id).name, color: personOf(room, id).color }))}
            rankPoints={editing.rankPoints}
            impactTypes={g.impactTypes}
            initial={toRound(editing)}
            onSave={(r) => void updateRound(r)}
            onCancel={() => setEditing(null)}
            saveLabel="Lưu thay đổi"
            inModal
          />
        )}
      </Modal>

      <Modal
        open={!!deleting}
        title={`Xoá ván ${deleting?.no ?? ""}?`}
        onClose={() => setDeleting(null)}
        actions={[
          {
            label: "Xoá ván",
            variant: "danger",
            onClick: () => {
              if (deleting) void api.act("deleteRound", { id: deleting.id }).catch(() => {});
              setDeleting(null);
            },
          },
          { label: "Huỷ", onClick: () => setDeleting(null) },
        ]}
      >
        <p className="text-slate-700">Các ván sau sẽ được đánh số lại. Mọi máy trong phòng cập nhật ngay.</p>
      </Modal>

      <Modal
        open={clearOpen}
        title="Xoá hết ván?"
        onClose={() => setClearOpen(false)}
        actions={[
          {
            label: "Lưu vào lịch sử máy này rồi xoá",
            variant: "primary",
            onClick: () => {
              saveToLocalHistory();
              void api.act("clearRounds", {}, { guard: true }).catch(() => {});
              setClearOpen(false);
            },
          },
          {
            label: "Xoá luôn",
            variant: "danger",
            onClick: () => {
              void api.act("clearRounds", {}, { guard: true }).catch(() => {});
              setClearOpen(false);
            },
          },
          { label: "Huỷ", onClick: () => setClearOpen(false) },
        ]}
      >
        <p className="text-slate-700">Toàn bộ {g.rounds.length} ván của phòng sẽ bị xoá trên mọi máy.</p>
      </Modal>

      <Modal open={shareOpen} title="Chia sẻ kết quả" onClose={() => setShareOpen(false)}>
        <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm">{shareText}</pre>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={() => navigator.clipboard?.writeText(shareText).catch(() => {})} className="h-12 rounded-xl bg-slate-100 font-semibold">
            ⧉ Chép
          </button>
          <button onClick={() => navigator.share?.({ text: shareText }).catch(() => {})} className="h-12 rounded-xl bg-blue-600 font-semibold text-white">
            ↗ Gửi
          </button>
        </div>
      </Modal>

      {amHost && settingsOpen && (
        <ScoreSettings
          view={g}
          playerCount={players.length}
          onClose={() => setSettingsOpen(false)}
          onSave={async (patch) => {
            try {
              await api.act("updateSettings", patch, { guard: true });
              setSettingsOpen(false);
            } catch {}
          }}
        />
      )}
    </div>
  );

  function saveToLocalHistoryFlash() {
    saveToLocalHistory();
    setFlash("Đã lưu vào Lịch sử của máy này");
    window.setTimeout(() => setFlash(null), 2000);
  }
}

// ---------------- Luật phòng (chủ phòng) ----------------

function ScoreSettings({
  view,
  playerCount,
  onClose,
  onSave,
}: {
  view: ScoreView;
  playerCount: number;
  onClose: () => void;
  onSave: (patch: { gameName: string; rankPoints: number[] | null; impactTypes: ImpactType[]; anyoneCanEdit: boolean }) => void;
}) {
  const [gameName, setGameName] = useState(view.gameName);
  const [points, setPoints] = useState<string[]>(view.rankPoints.map(String));
  const [impacts, setImpacts] = useState<ImpactType[]>(view.impactTypes);
  const [anyone, setAnyone] = useState(view.anyoneCanEdit);

  const nums = points.map((p) => Number(p));
  const errors = validateRankPoints(nums, playerCount);
  const impactErrors = impacts.some((t) => !t.name.trim() || !(t.points > 0));
  const isDefault = JSON.stringify(nums) === JSON.stringify(defaultRankPoints(playerCount));

  return (
    <Modal
      open
      title="Luật của phòng"
      onClose={onClose}
      full
      actions={[
        {
          label: "Lưu luật",
          variant: "primary",
          disabled: errors.length > 0 || impactErrors || !gameName.trim(),
          onClick: () => onSave({ gameName: gameName.trim(), rankPoints: isDefault ? null : nums, impactTypes: impacts, anyoneCanEdit: anyone }),
        },
        { label: "Huỷ", onClick: onClose },
      ]}
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Tên trò chơi
          <input value={gameName} maxLength={40} onChange={(e) => setGameName(e.target.value)} className="h-12 rounded-xl border border-slate-300 px-3 text-base font-normal" />
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between text-sm font-semibold">
            <span>Điểm theo hạng ({playerCount} người)</span>
            <button onClick={() => setPoints(defaultRankPoints(playerCount).map(String))} className="text-blue-600 underline">
              Về mặc định
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {points.map((p, i) => (
              <label key={i} className="flex items-center gap-2 text-sm">
                <span className="w-14 shrink-0">Hạng {i + 1}</span>
                <input
                  inputMode="numeric"
                  value={p}
                  onChange={(e) => setPoints((xs) => xs.map((x, j) => (j === i ? e.target.value.replace(/[^\d-]/g, "") : x)))}
                  className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-center"
                />
              </label>
            ))}
          </div>
          <p className={`mt-1 text-sm ${errors.length ? "text-red-600" : "text-slate-500"}`}>
            Tổng: {sum(nums.filter(Number.isFinite))} {errors.length ? `· ${errors.join(" · ")}` : "✓"}
          </p>
          <p className="text-xs text-slate-500">Có người vào hoặc rời phòng thì bảng điểm tự về mặc định cho số người mới.</p>
        </div>

        <div>
          <div className="mb-1 text-sm font-semibold">Tác động</div>
          <ul className="flex flex-col gap-1.5">
            {impacts.map((t, i) => (
              <li key={t.id} className="flex items-center gap-2">
                <input
                  value={t.name}
                  maxLength={40}
                  onChange={(e) => setImpacts((xs) => xs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-2"
                />
                <input
                  inputMode="numeric"
                  value={String(t.points || "")}
                  onChange={(e) => setImpacts((xs) => xs.map((x, j) => (j === i ? { ...x, points: Number(e.target.value.replace(/\D/g, "")) } : x)))}
                  className="h-11 w-16 rounded-lg border border-slate-300 px-2 text-center"
                />
                <button onClick={() => setImpacts((xs) => xs.filter((_, j) => j !== i))} className="h-11 w-10 text-red-600" aria-label="Xoá tác động">
                  ✕
                </button>
              </li>
            ))}
          </ul>
          {impacts.length < 20 && (
            <button onClick={() => setImpacts((xs) => [...xs, { id: newId(), name: `Tác động ${xs.length + 1}`, points: 5 }])} className="mt-2 h-10 w-full rounded-lg bg-slate-100 text-sm font-semibold">
              + Thêm tác động
            </button>
          )}
        </div>

        <label className="flex min-h-[48px] items-center justify-between gap-3">
          <span>Ai cũng được nhập và sửa ván</span>
          <input type="checkbox" checked={anyone} onChange={(e) => setAnyone(e.target.checked)} className="h-6 w-6" />
        </label>
      </div>
    </Modal>
  );
}
