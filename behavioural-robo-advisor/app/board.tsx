/** The ten years as a snakes and ladders board: one square a month, one row a year, starting at the bottom left. */
import { EVENTS, MONTHS } from "../lib/simulate";
import type { EventId } from "../lib/types";

const SIZE = 60;
export function square(month: number) {
  const row = Math.floor(month / 12);
  const step = month % 12;
  return { x: (row % 2 ? 11 - step : step) * SIZE + SIZE / 2, y: (9 - row) * SIZE + SIZE / 2 };
}
export const EVENT_NAME: Record<EventId, string> = { bonus: "First bonus", tip: "Hot tip", crash: "Market crash", medical: "Medical bill", delay: "Late salary", boom: "Market boom" };
const GOOD: EventId[] = ["bonus", "boom"];

function Snake({ month }: { month: number }) {
  const { x, y } = square(month);
  const d = x > 360 ? -1 : 1;
  // Snakes near the bottom are flatter, so they stay on the board.
  const h = Math.min(1, (578 - y) / 108);
  const path = `M${x} ${y} c ${d * 52} ${14 * h}, ${d * 6} ${52 * h}, ${d * 58} ${62 * h} s ${d * 14} ${50 * h}, ${d * 66} ${44 * h}`;
  return (
    <g>
      <path d={path} fill="none" stroke="#8f2415" strokeWidth="17" strokeLinecap="round" />
      <path d={path} fill="none" stroke="#e2523a" strokeWidth="12" strokeLinecap="round" />
      <path d={path} fill="none" stroke="#ffd15c" strokeWidth="4" strokeDasharray="2 13" strokeLinecap="round" />
      <ellipse cx={x} cy={y} rx="17" ry="14" fill="#e2523a" stroke="#8f2415" strokeWidth="2.5" />
      <circle cx={x - 6} cy={y - 4} r="3.6" fill="#fff" />
      <circle cx={x + 6} cy={y - 4} r="3.6" fill="#fff" />
      <circle cx={x - 6} cy={y - 4} r="1.7" fill="#241536" />
      <circle cx={x + 6} cy={y - 4} r="1.7" fill="#241536" />
      <path d={`M${x} ${y + 13} v7 m0 0 l-4 5 m4 -5 l4 5`} stroke="#8f2415" strokeWidth="2" fill="none" />
    </g>
  );
}
function Ladder({ month }: { month: number }) {
  const { x, y } = square(month);
  const lean = x > 360 ? -46 : 46;
  const up = month < 12 ? 62 : 112;
  const rungs = [0.12, 0.31, 0.5, 0.69, 0.88];
  return (
    <g strokeLinecap="round">
      {[-11, 11].map((o) => <line key={o} x1={x + o} y1={y + 6} x2={x + o + lean} y2={y - up} stroke="#0b5566" strokeWidth="7" />)}
      {rungs.map((t) => <line key={t} x1={x - 11 + lean * t} y1={y + 6 - (up + 6) * t} x2={x + 11 + lean * t} y2={y + 6 - (up + 6) * t} stroke="#0a86a0" strokeWidth="6" />)}
    </g>
  );
}

export default function Board({ month, next }: { month: number; next?: EventId | null }) {
  const token = square(Math.min(MONTHS - 1, Math.max(0, month)));
  const at = EVENTS.find((e) => e.id === next);
  return (
    <svg className="board" viewBox="-6 -6 732 612" role="img" aria-label={`A board of 120 months. The token is at year ${Math.floor(Math.max(0, month) / 12) + 1}, month ${(Math.max(0, month) % 12) + 1}.`}>
      <rect x="-6" y="-6" width="732" height="612" rx="14" fill="#241536" />
      {Array.from({ length: MONTHS }, (_, m) => {
        const { x, y } = square(m);
        const fill = m <= month ? "#ffd15c" : ["#fff", "#fdeccb", "#d9eff2"][(Math.floor(m / 12) + m) % 3];
        return (
          <g key={m}>
            <rect x={x - 29} y={y - 29} width="58" height="58" rx="5" fill={fill} />
            {m % 12 === 0 && <text x={x - 24} y={y - 13} className="year">Y{m / 12 + 1}</text>}
          </g>
        );
      })}
      {EVENTS.map((e) => (GOOD.includes(e.id) ? <Ladder key={e.id} month={e.month} /> : <Snake key={e.id} month={e.month} />))}
      {at && <rect x={square(at.month).x - 29} y={square(at.month).y - 29} width="58" height="58" rx="5" fill="none" stroke="#241536" strokeWidth="5" />}
      <g className="token" style={{ transform: `translate(${token.x}px, ${token.y}px)` }}>
        <ellipse cx="0" cy="17" rx="17" ry="6" fill="#241536" opacity="0.3" />
        <path d="M-15 15 Q0 22 15 15 L8 -4 H-8 Z" fill="#5a2a8a" stroke="#241536" strokeWidth="2.5" />
        <circle cx="0" cy="-12" r="11" fill="#7d43b8" stroke="#241536" strokeWidth="2.5" />
        <circle cx="-4" cy="-16" r="3" fill="#cda6ee" />
      </g>
    </svg>
  );
}
