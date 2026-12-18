"use client";

import { useState } from "react";
import type { AppState, Round } from "@/lib/types";
import { computeRoundScores, computeStandings, formatPoints } from "@/lib/scoring";
import { buildRulesText, buildShareText, formatDateTime } from "@/lib/session";
import { RoundEditor } from "./RoundEditor";
import { ClearDialog, Modal } from "./Modal";
import { ColorDot, PlayerName, pointsClass } from "./PlayerChip";

export function PlayScreen({
  state,
  onAddRound,
  onUpdateRound,
  onDeleteRound,
  onClearRounds,
  onNewSession,
  onGoSetup,
}: {
  state: AppState;
  onAddRound: (r: Round) => void;
  onUpdateRound: (r: Round) => void;
  onDeleteRound: (id: string) => void;
  onClearRounds: (saveHistory: boolean) => void;
  onNewSession: (saveHistory: boolean) => void;
  onGoSetup: () => void;
}) {
  const { players, rounds } = state;
  const [editing, setEditing] = useState<Round | null>(null);
  const [deleting, setDeleting] = useState<{ round: Round; index: number } | null>(null);
  const [dialog, setDialog] = useState<null | "clear" | "new">(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);

  if (players.length < 2) {
    return (
      <div className="mt-10 flex flex-col items-center gap-4 text-center">
        <p className="text-slate-600">Chưa có đủ người chơi.</p>
        <button onClick={onGoSetup} className="h-14 rounded-xl bg-blue-600 px-6 text-lg font-semibold text-white">
          Thiết lập người chơi
        </button>
      </div>
    );
  }

  const standings = computeStandings(players, rounds);

  return (
    <div className="flex flex-col gap-5">
      {/* Bảng tổng */}
      <section className="grid grid-cols-2 gap-2">
        {standings.map(({ player, total, rank }) => (
          <div
            key={player.id}
            className={`relative overflow-hidden rounded-xl border px-3 py-2.5 pl-4 ${
              total > 0 ? "border-green-200 bg-green-50" : total < 0 ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"
            }`}
          >
            <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: player.color }} />
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-semibold">{player.name}</span>
              <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold text-slate-600">
                {rank == null ? "Hạng –" : `Hạng ${rank}`}
              </span>
            </div>
            <div className={`text-2xl font-bold tabular-nums ${pointsClass(total)}`}>{formatPoints(total)}</div>
          </div>
        ))}
      </section>

      {/* Luật & hướng dẫn */}
      <details className="group rounded-2xl bg-white shadow-sm" open={rounds.length === 0 && !!state.guide.trim()}>
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-3 font-semibold [&::-webkit-details-marker]:hidden">
          <span>📖 Luật &amp; hướng dẫn</span>
          <span className="text-slate-400 transition group-open:rotate-180">▾</span>
        </summary>
        <div className="border-t border-slate-100 px-3 pb-3 pt-2 text-sm">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {state.rankPoints.map((p, i) => (
              <span key={i} className={`rounded-lg bg-slate-100 px-2 py-1 font-semibold tabular-nums ${pointsClass(p)}`}>
                H{i + 1}: {formatPoints(p)}
              </span>
            ))}
          </div>
          {state.impactTypes.length > 0 && (
            <p className="mb-2 text-slate-600">
              ⚡ {state.impactTypes.map((t) => `${t.name} ${t.points} điểm`).join(" · ")}
            </p>
          )}
          {state.guide.trim() ? (
            <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-2.5 leading-relaxed text-slate-800">{state.guide}</p>
          ) : (
            <p className="text-slate-500">
              Chưa có hướng dẫn.{" "}
              <button onClick={onGoSetup} className="font-semibold text-blue-600 underline">
                Ghi hướng dẫn ở màn Luật
              </button>
            </p>
          )}
        </div>
      </details>

      {/* Nhập ván mới */}
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">Ván {rounds.length + 1}</h2>
        <RoundEditor
          key={editorKey}
          players={players}
          rankPoints={state.rankPoints}
          impactTypes={state.impactTypes}
          onSave={(r) => {
            onAddRound(r);
            setEditorKey((k) => k + 1);
            setFlash(`Đã lưu ván ${rounds.length + 1}`);
            window.setTimeout(() => setFlash(null), 2000);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </section>

      {/* Hành động */}
      <section className="grid grid-cols-3 gap-2">
        <button onClick={() => setShareOpen(true)} className="h-14 rounded-xl bg-white text-sm font-semibold shadow-sm active:bg-slate-100">
          📤 Chia sẻ<br />kết quả / luật
        </button>
        <button
          onClick={() => setDialog("clear")}
          disabled={rounds.length === 0}
          className="h-14 rounded-xl bg-white text-sm font-semibold text-red-600 shadow-sm active:bg-slate-100 disabled:opacity-40"
        >
          🗑 Xoá hết ván
        </button>
        <button onClick={() => setDialog("new")} className="h-14 rounded-xl bg-white text-sm font-semibold shadow-sm active:bg-slate-100">
          ✨ Buổi mới
        </button>
      </section>

      {/* Danh sách ván */}
      <section>
        <h2 className="mb-2 text-lg font-bold">Các ván đã chơi</h2>
        {rounds.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có ván nào.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {rounds
              .map((round, index) => ({ round, index }))
              .reverse()
              .map(({ round, index }) => {
                const scores = computeRoundScores(players, round);
                const ordered = [...players].sort((a, b) => (round.ranks[a.id] ?? 99) - (round.ranks[b.id] ?? 99));
                const byId = new Map(players.map((p) => [p.id, p]));
                return (
                  <article key={round.id} className="rounded-xl bg-white p-3 shadow-sm">
                    <div className="mb-2 flex items-center justify-between">
                      <div>
                        <span className="font-bold">Ván {index + 1}</span>
                        <span className="ml-2 text-xs text-slate-400">{formatDateTime(round.createdAt)}</span>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => setEditing(round)} className="h-9 rounded-lg px-3 text-sm font-semibold text-blue-600 active:bg-blue-50">
                          Sửa
                        </button>
                        <button
                          onClick={() => setDeleting({ round, index })}
                          className="h-9 rounded-lg px-3 text-sm font-semibold text-red-600 active:bg-red-50"
                        >
                          Xoá
                        </button>
                      </div>
                    </div>
                    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      {ordered.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-1">
                          <span className="flex min-w-0 items-center gap-1">
                            <span className="w-5 shrink-0 text-right font-semibold text-slate-400">{round.ranks[p.id]}.</span>
                            <PlayerName player={p} />
                          </span>
                          <span className={`shrink-0 font-semibold tabular-nums ${pointsClass(scores[p.id])}`}>{formatPoints(scores[p.id])}</span>
                        </li>
                      ))}
                    </ul>
                    {round.impacts.length > 0 && (
                      <ul className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-600">
                        {round.impacts.map((imp) => {
                          const g = imp.gainerId ? byId.get(imp.gainerId) : undefined;
                          const l = imp.loserId ? byId.get(imp.loserId) : undefined;
                          return (
                            <li key={imp.id} className="flex flex-wrap items-center gap-x-1.5">
                              <span className="font-medium">⚡ {imp.name}:</span>
                              {g && (
                                <span className="inline-flex items-center gap-1 text-green-700">
                                  <ColorDot color={g.color} size={8} />
                                  {g.name} +{imp.points}
                                </span>
                              )}
                              <span className="text-slate-400">/</span>
                              {l && (
                                <span className="inline-flex items-center gap-1 text-red-700">
                                  <ColorDot color={l.color} size={8} />
                                  {l.name} −{imp.points}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                );
              })}
          </div>
        )}
      </section>

      {flash && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(10rem+env(safe-area-inset-bottom))] z-40 flex justify-center">
          <div className="rounded-full bg-slate-900/90 px-4 py-2 text-sm font-semibold text-white shadow-lg">✓ {flash}</div>
        </div>
      )}

      <Modal open={!!editing} full title={editing ? `Sửa ván ${rounds.findIndex((r) => r.id === editing.id) + 1}` : ""} onClose={() => setEditing(null)}>
        {editing && (
          <RoundEditor
            inModal
            players={players}
            rankPoints={state.rankPoints}
            impactTypes={state.impactTypes}
            initial={editing}
            saveLabel="Lưu thay đổi"
            onCancel={() => setEditing(null)}
            onSave={(r) => {
              onUpdateRound(r);
              setEditing(null);
            }}
          />
        )}
      </Modal>

      <Modal
        open={!!deleting}
        title={deleting ? `Xoá ván ${deleting.index + 1}?` : ""}
        onClose={() => setDeleting(null)}
        actions={[
          {
            label: "Xoá ván",
            variant: "danger",
            onClick: () => {
              if (deleting) onDeleteRound(deleting.round.id);
              setDeleting(null);
            },
          },
          { label: "Huỷ", onClick: () => setDeleting(null) },
        ]}
      >
        <p className="text-slate-700">Các ván sau sẽ được đánh số lại. Tổng điểm sẽ tự tính lại.</p>
      </Modal>

      <ClearDialog
        open={dialog === "clear"}
        title="Xoá hết ván?"
        message={`Xoá cả ${rounds.length} ván đã chơi. Người chơi và luật được giữ nguyên.`}
        hasRounds={rounds.length > 0}
        confirmLabel="Xoá"
        onCancel={() => setDialog(null)}
        onConfirm={(save) => {
          onClearRounds(save);
          setDialog(null);
        }}
      />
      <ClearDialog
        open={dialog === "new"}
        title="Bắt đầu buổi mới?"
        message={
          rounds.length > 0
            ? `Xoá ${rounds.length} ván hiện tại và chọn lại người chơi.`
            : "Chuyển sang màn Luật để chọn lại người chơi."
        }
        hasRounds={rounds.length > 0}
        confirmLabel="Bắt đầu"
        onCancel={() => setDialog(null)}
        onConfirm={(save) => {
          onNewSession(save);
          setDialog(null);
        }}
      />
      <ShareModal
        open={shareOpen}
        resultText={shareOpen ? buildShareText(state) : ""}
        rulesText={shareOpen ? buildRulesText(state) : ""}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}

function ShareModal({
  open,
  resultText,
  rulesText,
  onClose,
}: {
  open: boolean;
  resultText: string;
  rulesText: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [kind, setKind] = useState<"result" | "rules">("result");
  const text = kind === "result" ? resultText : rulesText;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.getElementById("share-text") as HTMLTextAreaElement | null;
      ta?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const actions = [
    { label: copied ? "✓ Đã sao chép" : "Sao chép", onClick: copy, variant: "primary" as const },
    ...(canShare
      ? [{ label: "Gửi qua ứng dụng khác…", onClick: () => navigator.share({ text }).catch(() => undefined) }]
      : []),
    { label: "Đóng", onClick: onClose },
  ];

  return (
    <Modal open={open} title="Chia sẻ" onClose={onClose} actions={actions}>
      <div className="mb-2 grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 text-sm">
        {(
          [
            ["result", "Kết quả"],
            ["rules", "Luật chơi"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`h-10 rounded-md ${kind === k ? "bg-white font-semibold shadow-sm" : "text-slate-600"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <textarea
        id="share-text"
        readOnly
        value={text}
        rows={Math.min(14, text.split("\n").length + 1)}
        className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-sm"
      />
    </Modal>
  );
}
