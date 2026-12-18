"use client";

import { useEffect, useRef, useState } from "react";
import { tick, vibrate } from "@/lib/sound";

const SEGMENTS = 8;
const SEG_ANGLE = 360 / SEGMENTS;
const COLORS = ["#c81e1e", "#e0a100", "#b91c1c", "#f59e0b", "#dc2626", "#d97706", "#991b1b", "#eab308"];

/**
 * Vòng quay 8 bao lì xì. Mỗi lần `spinToken` tăng thì quay một lượt, chậm dần, kêu tạch tạch rồi dừng.
 */
export function LixiWheel({ spinToken, sound, onDone }: { spinToken: number; sound: boolean; onDone: (segment: number) => void }) {
  const [angle, setAngle] = useState(0);
  const angleRef = useRef(0);
  const doneRef = useRef(onDone);
  const soundRef = useRef(sound);
  useEffect(() => {
    doneRef.current = onDone;
    soundRef.current = sound;
  });

  useEffect(() => {
    if (spinToken === 0) return;
    const start = angleRef.current;
    const total = 360 * (5 + Math.floor(Math.random() * 2)) + Math.random() * 360;
    const duration = 4200 + Math.random() * 1200;
    const t0 = performance.now();
    let lastSeg = Math.floor(start / SEG_ANGLE);
    let raf = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - t, 4); // chậm dần
      const a = start + total * eased;
      angleRef.current = a;
      setAngle(a);
      const seg = Math.floor(a / SEG_ANGLE);
      if (seg !== lastSeg) {
        lastSeg = seg;
        if (soundRef.current) tick();
      }
      if (t < 1) raf = requestAnimationFrame(frame);
      else {
        vibrate(30);
        // Đoạn đang nằm dưới kim (kim ở đỉnh vòng quay).
        const normalized = ((a % 360) + 360) % 360;
        const segment = Math.floor(((360 - normalized) % 360) / SEG_ANGLE);
        doneRef.current(segment);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [spinToken]);

  const r = 140;
  const c = 150;
  const wedge = (i: number) => {
    const a0 = ((i * SEG_ANGLE - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * SEG_ANGLE - 90) * Math.PI) / 180;
    return `M${c},${c} L${c + r * Math.cos(a0)},${c + r * Math.sin(a0)} A${r},${r} 0 0 1 ${c + r * Math.cos(a1)},${c + r * Math.sin(a1)} Z`;
  };

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[320px]">
      {/* Kim chỉ */}
      <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1">
        <svg width="34" height="40" viewBox="0 0 34 40" aria-hidden>
          <path d="M17 38 L3 6 Q17 -4 31 6 Z" fill="#facc15" stroke="#92400e" strokeWidth="2.5" />
        </svg>
      </div>
      <svg viewBox="0 0 300 300" className="h-full w-full drop-shadow-xl" role="img" aria-label="Vòng quay lì xì">
        <circle cx={c} cy={c} r={148} fill="#7f1d1d" />
        <circle cx={c} cy={c} r={145} fill="#fbbf24" />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "150px 150px" }}>
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const mid = ((i + 0.5) * SEG_ANGLE - 90) * (Math.PI / 180);
            const tx = c + 95 * Math.cos(mid);
            const ty = c + 95 * Math.sin(mid);
            return (
              <g key={i}>
                <path d={wedge(i)} fill={COLORS[i]} stroke="#fde68a" strokeWidth="2" />
                <g transform={`translate(${tx} ${ty}) rotate(${(i + 0.5) * SEG_ANGLE})`}>
                  <rect x="-14" y="-19" width="28" height="38" rx="4" fill="#dc2626" stroke="#fde68a" strokeWidth="2" />
                  <path d="M-14 -11 Q0 0 14 -11" fill="none" stroke="#fde68a" strokeWidth="2" />
                  <circle cx="0" cy="-3" r="5.5" fill="#facc15" />
                  <text x="0" y="14" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fde68a">
                    {i + 1}
                  </text>
                </g>
              </g>
            );
          })}
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const a = ((i * SEG_ANGLE - 90) * Math.PI) / 180;
            return <circle key={i} cx={c + 138 * Math.cos(a)} cy={c + 138 * Math.sin(a)} r="3.5" fill="#fff7cc" />;
          })}
        </g>
        <circle cx={c} cy={c} r="34" fill="#991b1b" stroke="#facc15" strokeWidth="5" />
        <text x={c} y={c + 7} textAnchor="middle" fontSize="20" fontWeight="800" fill="#fde68a">
          Lộc
        </text>
      </svg>
    </div>
  );
}
