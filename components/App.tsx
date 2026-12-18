"use client";

import { useCallback, useEffect, useState } from "react";
import type { AppState, Round } from "@/lib/types";
import { loadState, saveState } from "@/lib/storage";
import { withHistory } from "@/lib/session";
import { PlayScreen } from "./PlayScreen";
import { SetupScreen, type SetupData } from "./SetupScreen";
import { HistoryScreen } from "./HistoryScreen";
import { GuideScreen } from "./GuideScreen";

type Tab = "play" | "setup" | "history" | "guide";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "play", label: "Chơi", icon: "🎲" },
  { id: "setup", label: "Luật", icon: "⚙️" },
  { id: "history", label: "Lịch sử", icon: "📜" },
  { id: "guide", label: "Hướng dẫn", icon: "❓" },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [tab, setTab] = useState<Tab>("play");
  const [setupKey, setSetupKey] = useState(0);

  useEffect(() => {
    const s = loadState();
    setState(s);
    // Lần đầu mở app (chưa có người chơi) thì cho xem hướng dẫn trước.
    if (s.players.length < 2) setTab(s.history.length === 0 ? "guide" : "setup");
  }, []);

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => (s ? fn(s) : s)), []);

  const goTab = (t: Tab) => {
    setTab(t);
    if (t === "setup") setSetupKey((k) => k + 1); // mở lại thì lấy dữ liệu mới nhất
    window.scrollTo({ top: 0 });
  };

  if (!state) {
    return <div className="flex min-h-dvh items-center justify-center text-slate-400">Đang tải…</div>;
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-slate-100/90 px-4 pb-2 pt-safe backdrop-blur">
        <h1 className="truncate pt-2 text-lg font-bold">
          Trò {state.gameName}: <span className="text-blue-600">đã chơi {state.rounds.length} ván</span>
        </h1>
      </header>

      <main className="flex-1 px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-3">
        {tab === "play" && (
          <PlayScreen
            state={state}
            onGoSetup={() => goTab("setup")}
            onAddRound={(r: Round) => update((s) => ({ ...s, rounds: [...s.rounds, r] }))}
            onUpdateRound={(r: Round) => update((s) => ({ ...s, rounds: s.rounds.map((x) => (x.id === r.id ? r : x)) }))}
            onDeleteRound={(id) => update((s) => ({ ...s, rounds: s.rounds.filter((x) => x.id !== id) }))}
            onClearRounds={(save) => update((s) => ({ ...(save ? withHistory(s) : s), rounds: [] }))}
            onNewSession={(save) => {
              update((s) => ({ ...(save ? withHistory(s) : s), rounds: [] }));
              goTab("setup");
            }}
          />
        )}
        {tab === "setup" && (
          <SetupScreen
            key={setupKey}
            state={state}
            onSave={(data: SetupData, { clearRounds, saveHistory }) => {
              update((s) => {
                const base = saveHistory ? withHistory(s) : s;
                return { ...base, ...data, rounds: clearRounds ? [] : base.rounds };
              });
              goTab("play");
            }}
          />
        )}
        {tab === "history" && (
          <HistoryScreen
            state={state}
            onSaveCurrent={() => update(withHistory)}
            onDeleteEntry={(id) => update((s) => ({ ...s, history: s.history.filter((h) => h.id !== id) }))}
            onImport={(s) => {
              setState(s);
              setSetupKey((k) => k + 1);
            }}
          />
        )}
        {tab === "guide" && <GuideScreen onGoSetup={() => goTab("setup")} onGoPlay={() => goTab("play")} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => goTab(t.id)}
              className={`flex h-16 flex-col items-center justify-center gap-0.5 text-sm font-semibold ${
                tab === t.id ? "text-blue-600" : "text-slate-500"
              }`}
              aria-current={tab === t.id ? "page" : undefined}
            >
              <span className="text-xl leading-none">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
