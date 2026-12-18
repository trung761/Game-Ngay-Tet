"use client";

import { useEffect, useRef, useState } from "react";
import { tick, vibrate } from "@/lib/sound";

const ENVELOPES = 8;
const COLORS = ["#c81e1e", "#e0a100", "#b91c1c", "#f59e0b", "#dc2626", "#d97706", "#991b1b", "#eab308"];

export type WheelSpin = {
  /** Đổi key = một lượt quay mới. */
  key: string | number;
  /** Ô (0..7) mà vòng phải dừng đúng vào. */
  slot: number;
  /** Mốc bắt đầu theo giờ của máy này (Date.now). Mọi máy dùng cùng mốc nên dừng gần như cùng lúc. */
  startAt: number;
  duration: number;
};

/** Góc (độ) để kim ở đỉnh chỉ vào giữa ô `slot`, có lệch nhẹ cho tự nhiên. */
function targetAngle(slot: number, key: string | number, segments: number): number {
  const SEG_ANGLE = 360 / segments;
  let h = 0;
  for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const jitter = ((h % 1000) / 1000 - 0.5) * SEG_ANGLE * 0.6;
  return (((360 - (slot + 0.5) * SEG_ANGLE + jitter) % 360) + 360) % 360;
}

/**
 * Vòng quay: mặc định 8 bao lì xì; truyền `labels` thì mỗi ô ghi một nhãn (ví dụ mệnh giá). Mỗi lượt `spin` mới thì quay chậm dần, kêu tạch tạch rồi dừng đúng ô `slot`.
 * Máy vào muộn (đã quá thời gian quay) thì hiện thẳng vị trí dừng.
 */
export function LixiWheel({
  spin,
  sound,
  onDone,
  labels,
}: {
  labels?: string[];
  spin: WheelSpin | null;
  sound: boolean;
  onDone?: (slot: number, late: boolean) => void;
}) {
  const [angle, setAngle] = useState(0);
  const angleRef = useRef(0);
  const doneRef = useRef(onDone);
  const soundRef = useRef(sound);
  const SEGMENTS = labels?.length || ENVELOPES;
  const SEG_ANGLE = 360 / SEGMENTS;
  const segRef = useRef(SEG_ANGLE);
  useEffect(() => {
    doneRef.current = onDone;
    soundRef.current = sound;
    segRef.current = 360 / (labels?.length || ENVELOPES);
  });

  const key = spin?.key;
  useEffect(() => {
    if (!spin) return;
    const start = angleRef.current;
    const SEG_ANGLE = segRef.current;
    const target = targetAngle(spin.slot, spin.key, Math.round(360 / SEG_ANGLE));
    const delta = (((target - (start % 360)) % 360) + 360) % 360;
    const total = 360 * 5 + delta;
    const end = start + total;

    if (Date.now() >= spin.startAt + spin.duration) {
      angleRef.current = end;
      setAngle(end);
      doneRef.current?.(spin.slot, true);
      return;
    }

    let lastSeg = Math.floor(start / SEG_ANGLE);
    let raf = 0;
    const frame = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - spin.startAt) / spin.duration));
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
        doneRef.current?.(spin.slot, false);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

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
            if (labels) {
              const lx = c + 100 * Math.cos(mid);
              const ly = c + 100 * Math.sin(mid);
              const label = labels[i];
              return (
                <g key={i}>
                  <path d={wedge(i)} fill={COLORS[i % COLORS.length]} stroke="#fde68a" strokeWidth="2" />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${(i + 0.5) * SEG_ANGLE - 90} ${lx} ${ly})`}
                    fontSize={label.length > 5 ? 15 : 18}
                    fontWeight="900"
                    fill="#fffbeb"
                    stroke="#7f1d1d"
                    strokeWidth="0.8"
                    paintOrder="stroke"
                  >
                    {label}
                  </text>
                </g>
              );
            }
            return (
              <g key={i}>
                <path d={wedge(i)} fill={COLORS[i % COLORS.length]} stroke="#fde68a" strokeWidth="2" />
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
