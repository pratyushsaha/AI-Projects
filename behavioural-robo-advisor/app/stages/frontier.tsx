"use client";

import { useState } from "react";
import { ASSETS, expected, FRONTIER, RETURN, SPREAD, volatility } from "../../lib/portfolio";
import type { Mix } from "../../lib/types";

const W = 480;
const H = 340;
const x = (risk: number) => 46 + (risk / 0.19) * (W - 66);
const y = (reward: number) => H - 42 - ((reward - 0.065) / 0.05) * (H - 66);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const LINE = FRONTIER.map((p, i) => `${i ? "L" : "M"}${x(p.risk).toFixed(1)} ${y(p.reward).toFixed(1)}`).join("");
const NAME = { equity: "Only shares", debt: "Only deposits", gold: "Only gold" };

/** Every best mix, from calm to bumpy, with the plan marked on it. */
export default function Frontier({ mix, said }: { mix: Mix; said: Mix }) {
  const mine = volatility(mix);
  const nearest = FRONTIER.reduce((best, p, i) => (Math.abs(p.risk - mine) < Math.abs(FRONTIER[best].risk - mine) ? i : best), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const point = FRONTIER[picked ?? nearest];
  const loss = 1.645 * point.risk - point.reward;
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const risk = ((((e.clientX - box.left) / box.width) * W - 46) / (W - 66)) * 0.19;
    setPicked(FRONTIER.reduce((best, p, i) => (Math.abs(p.risk - risk) < Math.abs(FRONTIER[best].risk - risk) ? i : best), 0));
  };
  const far = Math.abs(volatility(said) - mine) > 0.008;
  return (
    <figure className="frontier">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Expected yearly return against yearly ups and downs. Your mix expects ${pct(expected(mix))} with typical swings of ${pct(mine)}.`} onPointerMove={move} onPointerDown={move}>
        {[0.07, 0.08, 0.09, 0.1, 0.11].map((r) => <g key={r}><line x1="46" x2={W - 20} y1={y(r)} y2={y(r)} className="grid" /><text x="38" y={y(r) + 4} textAnchor="end">{Math.round(r * 100)}%</text></g>)}
        {[0, 0.05, 0.1, 0.15].map((r) => <text key={r} x={x(r)} y={H - 22} textAnchor="middle">{Math.round(r * 100)}%</text>)}
        <text x={W - 20} y={H - 4} textAnchor="end">Typical yearly swing</text>
        <text x="46" y="14">Expected yearly return</text>
        <path d={LINE} />
        {ASSETS.map((a) => <g key={a}><circle cx={x(SPREAD[a])} cy={y(RETURN[a])} r="5" className={a} /><text x={x(SPREAD[a])} y={y(RETURN[a]) + (a === "equity" ? -11 : 20)} textAnchor={a === "debt" ? "start" : "end"}>{NAME[a]}</text></g>)}
        {far && <g><circle cx={x(volatility(said))} cy={y(expected(said))} r="6" className="said" /><text x={x(volatility(said)) - 10} y={y(expected(said)) - 9} textAnchor="end">From your answers alone</text></g>}
        {picked !== null && picked !== nearest && <circle cx={x(point.risk)} cy={y(point.reward)} r="6" className="picked" />}
        <circle cx={x(mine)} cy={y(expected(mix))} r="9" className="mine" />
        <text x={x(mine) + 12} y={y(expected(mix)) + 18} className="strong">Your mix</text>
      </svg>
      <label htmlFor="slide">Slide along the line to compare other mixes</label>
      <input id="slide" type="range" min={0} max={FRONTIER.length - 1} value={picked ?? nearest} onChange={(e) => setPicked(Number(e.target.value))} />
      <figcaption aria-live="polite"><b>{point.mix.equity}% shares, {point.mix.debt}% deposits, {point.mix.gold}% gold.</b> Expected return {pct(point.reward)} a year. {loss > 0 ? `About 1 year in 20, it could lose ${pct(loss)} or more.` : "Even in a bad year, about 1 in 20, it would be close to breaking even or better."}</figcaption>
    </figure>
  );
}
