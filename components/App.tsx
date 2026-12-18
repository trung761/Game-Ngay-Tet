"use client";

import { useCallback, useEffect, useState } from "react";
import type { AppState, Round } from "@/lib/types";
import { loadState, saveState } from "@/lib/storage";
import { withHistory } from "@/lib/session";
import { PlayScreen } from "./PlayScreen";
import { SetupScreen, type SetupData } from "./SetupScreen";
import { HistoryScreen } from "./HistoryScreen";
import { GuideScreen } from "./GuideScreen";
import { LixiScreen } from "./LixiScreen";
import { FortuneScreen } from "./FortuneScreen";
import { HomeScreen, useAutoReturn } from "./HomeScreen";

type Tab = "home" | "play" | "setup" | "history" | "lixi" | "fortune" | "guide";
type Main = "home" | "score" | "lixi" | "fortune" | "guide";

const MAIN_TABS: { id: Main; label: string; icon: string }[] = [
  { id: "home", label: "Trang chủ", icon: "🏠" },
  { id: "score", label: "Tính điểm", icon: "🎲" },
  { id: "lixi", label: "Lì xì", icon: "🧧" },
  { id: "fortune", label: "Xin quẻ", icon: "🎋" },
  { id: "guide", label: "Hướng dẫn", icon: "❓" },
];

const SCORE_TABS: { id: Tab; label: string }[] = [
  { id: "play", label: "Chơi" },
  { id: "setup", label: "Luật" },
  { id: "history", label: "Lịch sử" },
];

const mainOf = (t: Tab): Main => (t === "play" || t === "setup" || t === "history" ? "score" : t);

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [setupKey, setSetupKey] = useState(0);
  const [lastScoreTab, setLastScoreTab] = useState<Tab>("play");

  useEffect(() => {
    const s = loadState();
    setState(s);
  }, []);
  useAutoReturn();

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => (s ? fn(s) : s)), []);

  const goTab = (t: Tab) => {
    setTab(t);
    if (mainOf(t) === "score") setLastScoreTab(t);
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
          {mainOf(tab) === "score" && (
            <>
              Trò {state.gameName}: <span className="text-blue-600">đã chơi {state.rounds.length} ván</span>
            </>
          )}
          {tab === "lixi" && <span className="text-red-700">🧧 Vòng Quay Lì Xì</span>}
          {tab === "fortune" && <span className="text-red-700">🎋 Bốc Thăm Đầu Năm</span>}
          {tab === "guide" && "Hướng dẫn sử dụng"}
          {tab === "home" && <span className="text-red-700">🧧 Góc Tết</span>}
        </h1>
        {mainOf(tab) === "score" && (
          <div className="mt-2 grid grid-cols-3 rounded-xl bg-slate-200/70 p-0.5">
            {SCORE_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => goTab(t.id)}
                className={`h-9 rounded-lg text-sm font-semibold ${tab === t.id ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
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
        {tab === "lixi" && <LixiScreen state={state} update={update} onGoSetup={() => goTab("setup")} />}
        {tab === "fortune" && <FortuneScreen state={state} update={update} />}
        {tab === "home" && (
          <HomeScreen
            state={state}
            onLocal={(t) => goTab(t === "play" && state.players.length < 2 ? "setup" : t)}
            onGuide={() => goTab("guide")}
          />
        )}
        {tab === "guide" && <GuideScreen onGoSetup={() => goTab("setup")} onGoPlay={() => goTab("play")} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {MAIN_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => goTab(t.id === "score" ? lastScoreTab : t.id)}
              className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                mainOf(tab) === t.id ? "text-blue-600" : "text-slate-500"
              }`}
              aria-current={mainOf(tab) === t.id ? "page" : undefined}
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
