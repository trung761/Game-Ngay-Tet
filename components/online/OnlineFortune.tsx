"use client";

import { useEffect, useRef, useState } from "react";
import type { Fortune } from "@/lib/fortune-types";
import { TROI_CHO, findFortune, stickNumber } from "@/lib/fortune";
import { canvasToBlob, renderCollage, renderStory } from "@/lib/fortune-image";
import { knock, unlockAudio, vibrate } from "@/lib/sound";
import type { FortuneView } from "@/lib/online/types";
import { FortuneActions, FortunePaper, ImageModal, Tube, slug, useShakeSensor, type Stage } from "../FortuneScreen";
import { Modal } from "../Modal";
import { personOf, type GameProps } from "./OnlineRoom";

const SHAKE_MS = 1700;

export function OnlineFortune({ api, room }: GameProps<FortuneView>) {
  const g = room.game;
  const amHost = room.hostId === room.me;
  const mine = g.draws.find((d) => d.playerId === room.me);
  const [stage, setStage] = useState<Stage>(mine ? "paper" : "idle");
  const [stickNo, setStickNo] = useState("");
  const [viewing, setViewing] = useState<string>(room.me);
  const [rerolled, setRerolled] = useState(false);
  const [image, setImage] = useState<{ url: string; blob: Blob; name: string } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const find = (id: string): Fortune | undefined => findFortune(id, g.customs);

  // Quẻ của người khác vừa ra: hiện hiệu ứng trong “Quẻ cả nhóm”.
  const seen = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const now = new Map(g.draws.map((d) => [d.playerId, d.fortuneId]));
    if (seen.current) {
      const changed = [...now].filter(([id, f]) => id !== room.me && seen.current!.get(id) !== f).map(([id]) => id);
      if (changed.length) {
        setFresh((s) => new Set([...s, ...changed]));
        vibrate(20);
        window.setTimeout(() => setFresh((s) => new Set([...s].filter((x) => !changed.includes(x)))), 2500);
      }
    }
    seen.current = now;
    // Chủ phòng xoá hết quẻ: quay về ống xăm.
    if (!g.draws.some((d) => d.playerId === room.me) && stageRef.current === "paper") setStage("idle");
  }, [g.draws, room.me]);

  async function shake(reroll: boolean) {
    if (stageRef.current === "shaking" || stageRef.current === "stick") return;
    unlockAudio();
    setViewing(room.me);
    setRerolled(reroll);
    setStage("shaking");
    api.setActivity("shaking");
    vibrate([60, 40, 60, 40, 60, 40, 60]);
    const started = Date.now();
    try {
      // Server bốc quẻ trong lúc ống xăm đang lắc.
      const reply = (await api.act(reroll ? "redraw" : "draw", {})) as { fortuneId: string };
      await new Promise((r) => window.setTimeout(r, Math.max(0, SHAKE_MS - (Date.now() - started))));
      const f = find(reply.fortuneId);
      setStickNo(f ? stickNumber(f, g.customs) : "?");
      knock();
      vibrate(80);
      setStage("stick");
      window.setTimeout(() => setStage("paper"), 1300);
    } catch {
      setStage(reroll ? "paper" : "idle");
    } finally {
      api.setActivity(null);
    }
  }

  const { motionOn, motionMsg, enableMotion } = useShakeSensor(() => {
    if (stageRef.current === "idle" && !g.draws.some((d) => d.playerId === room.me)) void shake(false);
  });

  const viewDraw = g.draws.find((d) => d.playerId === viewing);
  const viewFortune = viewDraw ? find(viewDraw.fortuneId) : undefined;
  const viewName = personOf(room, viewing).name;
  const showPaper = viewing !== room.me ? !!viewFortune : stage === "paper" && !!viewFortune;

  async function makeStory() {
    if (!viewFortune) return;
    const blob = await canvasToBlob(renderStory(viewFortune, viewName));
    setImage({ url: URL.createObjectURL(blob), blob, name: `que-${slug(viewName)}.png` });
  }

  async function makeCollage() {
    const items = g.draws
      .map((d) => ({ ...personOf(room, d.playerId), fortune: find(d.fortuneId) }))
      .filter((x): x is { name: string; color: string; left: boolean; fortune: Fortune } => !!x.fortune);
    if (!items.length) return;
    const blob = await canvasToBlob(renderCollage(items));
    setImage({ url: URL.createObjectURL(blob), blob, name: "que-ca-nhom.png" });
  }

  const shakers = Object.entries(api.presence.activity)
    .filter(([id, a]) => id !== room.me && a === "shaking")
    .map(([id]) => personOf(room, id).name);

  return (
    <div className="flex flex-col gap-4">
      {shakers.length > 0 && (
        <div className="rounded-xl bg-amber-100 px-3 py-2 text-center text-sm font-semibold text-amber-900">
          <span className="inline-block animate-bounce">🎋</span> {shakers.join(", ")} đang lắc ống xăm…
        </div>
      )}

      {viewing !== room.me && (
        <button onClick={() => setViewing(room.me)} className="h-11 rounded-xl bg-white text-sm font-semibold text-blue-600 shadow-sm">
          ← Về quẻ của bạn
        </button>
      )}

      {!showPaper ? (
        <section className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-red-700 to-red-900 px-4 pb-5 pt-8 text-white shadow-md">
          <Tube stage={stage} stickNo={stickNo} />
          <p className="mb-3 mt-4 text-center text-sm opacity-90">
            {stage === "shaking" ? "Lạc lạc lạc… thành tâm khấn vái…" : stage === "stick" ? `Xăm số ${stickNo} văng ra!` : "Thành tâm khấn rồi lắc ống xăm trên máy của bạn."}
          </p>
          {stage === "idle" && (
            <>
              <button
                onClick={() => void shake(false)}
                className="h-16 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-xl font-black text-red-800 shadow-md active:scale-[0.98]"
              >
                🎋 LẮC ỐNG XĂM
              </button>
              {!motionOn && (
                <button onClick={enableMotion} className="mt-2 h-11 w-full rounded-xl bg-white/15 text-sm font-semibold active:bg-white/25">
                  📳 Bật lắc điện thoại thật
                </button>
              )}
              {motionMsg && <p className="mt-2 text-center text-xs opacity-90">{motionMsg}</p>}
            </>
          )}
        </section>
      ) : (
        viewFortune && (
          <>
            <FortunePaper fortune={viewFortune} name={viewName} key={`${viewing}-${viewDraw?.fortuneId}`} />
            <FortuneActions
              fortune={viewFortune}
              name={viewName}
              canReroll={viewing === room.me && !!viewDraw && !viewDraw.rerolled}
              onReroll={() => void shake(true)}
              onStory={makeStory}
              onNext={() => setViewing(room.me)}
              hasNext={false}
            />
            {viewing === room.me && rerolled && viewFortune.id === TROI_CHO.id && (
              <p className="-mt-2 text-center text-sm font-semibold text-red-700">😅 Đã bảo rồi mà… xin lại thì phải chịu thôi!</p>
            )}
          </>
        )
      )}

      <section className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">Quẻ cả nhóm</h2>
          <span className="text-xs text-slate-500">
            {g.draws.length}/{room.players.length} người
          </span>
        </div>
        {g.draws.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa ai xin quẻ. Quẻ của mọi người sẽ hiện ở đây ngay khi xin xong.</p>
        ) : (
          <ul className="mb-2 flex flex-col gap-1">
            {g.draws.map((d) => {
              const f = find(d.fortuneId);
              const p = personOf(room, d.playerId);
              return (
                <li key={d.playerId} className={fresh.has(d.playerId) ? "anim-rise-in" : ""}>
                  <button
                    onClick={() => {
                      setViewing(d.playerId);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm active:bg-slate-100 ${
                      fresh.has(d.playerId) ? "bg-amber-100 ring-2 ring-amber-300" : "bg-slate-50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="truncate">
                        {p.name}
                        {d.playerId === room.me && <span className="font-normal text-slate-500"> (bạn)</span>}
                      </span>
                    </span>
                    <span className="truncate text-red-700">
                      {f ? `${f.rank} · ${f.title}` : "(quẻ đã bị xoá)"}
                      {d.rerolled && " 🔁"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={makeCollage}
            disabled={g.draws.length === 0}
            className={`h-12 rounded-xl bg-red-600 text-sm font-semibold text-white active:bg-red-700 disabled:opacity-40 ${amHost ? "" : "col-span-2"}`}
          >
            🖼️ Ảnh ghép cả nhóm
          </button>
          {amHost && (
            <button onClick={() => setResetOpen(true)} disabled={g.draws.length === 0} className="h-12 rounded-xl bg-slate-100 text-sm font-semibold active:bg-slate-200 disabled:opacity-40">
              ↺ Xin quẻ lượt mới
            </button>
          )}
        </div>
      </section>

      {g.customs.length > 0 && (
        <section className="rounded-2xl bg-white p-3 text-sm shadow-sm">
          <label className="flex items-center justify-between gap-3">
            <span>
              Trộn {g.customs.length} quẻ nội bộ vào ống xăm{!amHost && " (chủ phòng chỉnh)"}
            </span>
            <input
              type="checkbox"
              checked={g.useCustoms}
              disabled={!amHost}
              onChange={(e) => void api.act("setUseCustoms", { useCustoms: e.target.checked }).catch(() => {})}
              className="h-6 w-6 shrink-0"
            />
          </label>
        </section>
      )}

      {image && <ImageModal image={image} onClose={() => setImage(null)} />}

      <Modal
        open={resetOpen}
        title="Xin quẻ lượt mới?"
        onClose={() => setResetOpen(false)}
        actions={[
          {
            label: "Xoá quẻ của cả phòng",
            variant: "danger",
            onClick: () => {
              void api.act("reset", {}, { guard: true }).catch(() => {});
              setStage("idle");
              setResetOpen(false);
            },
          },
          { label: "Huỷ", onClick: () => setResetOpen(false) },
        ]}
      >
        <p className="text-slate-700">Quẻ của mọi người trong phòng sẽ bị xoá để xin lại từ đầu.</p>
      </Modal>
    </div>
  );
}
