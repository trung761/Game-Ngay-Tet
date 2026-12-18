"use client";

import { useRef, useState } from "react";
import type { AppState, HistoryEntry } from "@/lib/types";
import { formatPoints } from "@/lib/scoring";
import { formatDateTime } from "@/lib/session";
import { migrate } from "@/lib/storage";
import { Modal } from "./Modal";
import { ColorDot, pointsClass } from "./PlayerChip";

export function HistoryScreen({
  state,
  onSaveCurrent,
  onDeleteEntry,
  onImport,
}: {
  state: AppState;
  onSaveCurrent: () => void;
  onDeleteEntry: (id: string) => void;
  onImport: (s: AppState) => void;
}) {
  const [deleting, setDeleting] = useState<HistoryEntry | null>(null);
  const [importing, setImporting] = useState<AppState | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const p = (x: number) => String(x).padStart(2, "0");
    const a = document.createElement("a");
    a.href = url;
    a.download = `tinh-diem-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ text: "Đã xuất file JSON." });
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = migrate(JSON.parse(await file.text()));
      setImporting(data);
    } catch (err) {
      setMessage({ text: `Không đọc được file: ${err instanceof Error ? err.message : "lỗi không rõ"}`, error: true });
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-1 font-semibold">Buổi hiện tại</h2>
        <p className="mb-2 text-sm text-slate-500">
          Trò {state.gameName}: {state.rounds.length} ván, {state.players.length} người.
        </p>
        <button
          onClick={() => {
            onSaveCurrent();
            setMessage({ text: "Đã lưu buổi hiện tại vào lịch sử." });
          }}
          disabled={state.rounds.length === 0}
          className="h-12 w-full rounded-xl bg-blue-600 font-semibold text-white active:bg-blue-700 disabled:bg-slate-300"
        >
          Lưu buổi này vào lịch sử
        </button>
      </section>

      {message && (
        <p className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{message.text}</p>
      )}

      <section>
        <h2 className="mb-2 text-lg font-bold">Lịch sử ({state.history.length})</h2>
        {state.history.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có buổi chơi nào được lưu.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {state.history.map((h) => (
              <article key={h.id} className="rounded-xl bg-white p-3 shadow-sm">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold">
                      Trò {h.gameName} · {h.roundCount} ván
                    </div>
                    <div className="text-xs text-slate-400">{formatDateTime(h.savedAt)}</div>
                  </div>
                  <button onClick={() => setDeleting(h)} className="h-9 rounded-lg px-3 text-sm font-semibold text-red-600 active:bg-red-50">
                    Xoá
                  </button>
                </div>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  {h.results.map((r, i) => (
                    <li key={i} className="flex items-center justify-between gap-1">
                      <span className="flex min-w-0 items-center gap-1">
                        <span className="w-5 shrink-0 text-right font-semibold text-slate-400">{r.rank ?? "–"}.</span>
                        <ColorDot color={r.color} />
                        <span className="truncate">{r.name}</span>
                      </span>
                      <span className={`shrink-0 font-semibold tabular-nums ${pointsClass(r.total)}`}>{formatPoints(r.total)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <h2 className="mb-1 font-semibold">Sao lưu dữ liệu</h2>
        <p className="mb-2 text-sm text-slate-500">Xuất ra file JSON để giữ lại hoặc chuyển sang máy khác.</p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={exportJson} className="h-12 rounded-xl bg-slate-100 font-semibold active:bg-slate-200">
            ⬇️ Xuất JSON
          </button>
          <button onClick={() => fileRef.current?.click()} className="h-12 rounded-xl bg-slate-100 font-semibold active:bg-slate-200">
            ⬆️ Nhập JSON
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      </section>

      <Modal
        open={!!deleting}
        title="Xoá khỏi lịch sử?"
        onClose={() => setDeleting(null)}
        actions={[
          {
            label: "Xoá",
            variant: "danger",
            onClick: () => {
              if (deleting) onDeleteEntry(deleting.id);
              setDeleting(null);
            },
          },
          { label: "Huỷ", onClick: () => setDeleting(null) },
        ]}
      >
        {deleting && (
          <p className="text-slate-700">
            Buổi trò {deleting.gameName} lúc {formatDateTime(deleting.savedAt)} sẽ bị xoá vĩnh viễn.
          </p>
        )}
      </Modal>

      <Modal
        open={!!importing}
        title="Nhập dữ liệu?"
        onClose={() => setImporting(null)}
        actions={[
          {
            label: "Thay thế dữ liệu hiện tại",
            variant: "danger",
            onClick: () => {
              if (importing) onImport(importing);
              setImporting(null);
              setMessage({ text: "Đã nhập dữ liệu." });
            },
          },
          { label: "Huỷ", onClick: () => setImporting(null) },
        ]}
      >
        {importing && (
          <p className="text-slate-700">
            File có trò {importing.gameName}, {importing.players.length} người, {importing.rounds.length} ván và {importing.history.length} buổi trong lịch sử.
            Toàn bộ dữ liệu đang có trên máy này sẽ bị thay thế. Nên xuất JSON trước để giữ lại.
          </p>
        )}
      </Modal>
    </div>
  );
}
