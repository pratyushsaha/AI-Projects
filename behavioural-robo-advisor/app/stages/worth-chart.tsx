"use client";

import { useEffect, useRef, useState } from "react";
import { rupees } from "../../lib/money";
import { EVENTS, type Life } from "../../lib/simulate";
import { EVENT_NAME } from "../board";

const lakh = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(n / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh`;
const H = 260;
const PAD = { left: 74, right: 14, top: 14, bottom: 30 };

export default function WorthChart({ yours, plan }: { yours: Life; plan: Life }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const values = [...yours.months, ...plan.months].map((m) => m.worth);
  const raw = Math.max(...values, 1);
  const unit = 10 ** Math.floor(Math.log10(raw / 4));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * unit).find((s) => raw / s <= 4.5)!;
  const low = Math.floor(Math.min(0, ...values) / step) * step;
  const high = Math.ceil(raw / step) * step;
  const x = (m: number) => PAD.left + (m / 119) * (width - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + ((high - v) / (high - low)) * (H - PAD.top - PAD.bottom);
  const line = (life: Life) => life.months.map((m, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(m.worth).toFixed(1)}`).join("");
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
  const point = at ?? 119;
  const event = EVENTS.find((e) => Math.abs(e.month - point) <= 2);

  return (
    <figure className="chart">
      <ul className="legend"><li><i className="yours" />Your ten years</li><li><i className="plan" />The same ten years with the plan</li></ul>
      <div ref={box}>
        <svg width={width} height={H} role="img" aria-label={`Net worth after ten years: ${rupees(yours.worth)} with your choices and ${rupees(plan.worth)} with the plan.`}
          onPointerMove={(e) => setAt(Math.min(119, Math.max(0, Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / (width - PAD.left - PAD.right)) * 119))))} onPointerLeave={() => setAt(null)}>
          {ticks.map((t) => <g key={t}><line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="grid" /><text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">{t === 0 ? "₹0" : lakh(t)}</text></g>)}
          {[1, 3, 5, 7, 9].map((yr) => <text key={yr} x={x((yr - 1) * 12 + 6)} y={H - 8} textAnchor="middle">Year {yr}</text>)}
          <path d={line(plan)} className="plan" />
          <path d={line(yours)} className="yours" />
          <line x1={x(point)} x2={x(point)} y1={PAD.top} y2={H - PAD.bottom} className="cross" />
          <circle cx={x(point)} cy={y(plan.months[point].worth)} r="5" className="plan" />
          <circle cx={x(point)} cy={y(yours.months[point].worth)} r="5" className="yours" />
        </svg>
      </div>
      <figcaption>
        Year {Math.floor(point / 12) + 1}, month {(point % 12) + 1}{event ? ` (${EVENT_NAME[event.id].toLowerCase()})` : ""}: <b>{rupees(yours.months[point].worth)}</b> with your choices, <b>{rupees(plan.months[point].worth)}</b> with the plan. Includes money already spent on the short-term goal, minus loans.
      </figcaption>
    </figure>
  );
}
