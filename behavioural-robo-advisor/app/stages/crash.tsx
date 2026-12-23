"use client";

import { useEffect, useState } from "react";
import { afterFall, FALL_PATH, fallResult, PAUSES, START, TOP_UP } from "../../lib/experiments";
import { rupees } from "../../lib/money";
import { CRASH_MOVES } from "../../lib/steps";
import type { CrashMove } from "../../lib/types";
import { OwnChoice, Title } from "../parts";
import type { Advisor } from "../use-advisor";

const HEADLINES = ["Shares slip. “Just a small dip,” says a friend.", "The news says it could get worse.", "Everyone in your office group is talking about selling."];
const [W, H] = [460, 260];

/** Money in shares falls in three steps, and the player decides at each one. */
export default function Crash({ seed, advisor, onDone, onBack }: { seed: number; advisor: Advisor; onDone: (moves: CrashMove[]) => void; onBack: () => void }) {
  const [week, setWeek] = useState(-1);
  const [moves, setMoves] = useState<CrashMove[]>([]);
  const path = [...FALL_PATH, ...afterFall(seed)];
  const sold = moves.at(-1) === "sell";
  const asking = !sold && moves.length < PAUSES.length && week === PAUSES[moves.length];
  const over = week === path.length - 1;
  useEffect(() => {
    if (week < 0 || asking || over) return;
    const timer = setTimeout(() => setWeek(week + 1), 420);
    return () => clearTimeout(timer);
  }, [week, asking, over]);

  const choose = (move: CrashMove) => { setMoves([...moves, move]); setWeek(week + 1); };
  const price = path[Math.max(0, week)];
  // Money already sold stays where it is.
  let units = START;
  let cash = 0;
  moves.forEach((m, i) => { const at = path[PAUSES[i]]; if (m === "sell") { cash = units * at; units = 0; } if (m === "add") units += TOP_UP / at; });
  const worth = cash + units * price;
  const result = fallResult(seed, moves);
  const x = (i: number) => 10 + (i / (path.length - 1)) * (W - 20);
  const y = (p: number) => 20 + ((1.06 - p) / 0.5) * (H - 40);
  const line = path.slice(0, Math.max(0, week) + 1).map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join("");
  return (
    <section className="play">
      <div className="play-in two">
        <div>
          <Title>{week < 0 ? "The falling market" : over ? (sold ? "You were out before the end" : "The year is over") : asking ? HEADLINES[moves.length] : "Watching the market"}</Title>
          {week < 0 && <><p className="lead">You’ve put {rupees(START)} into shares for something years away. Let’s see how the next few months go.</p><div className="nav"><button onClick={onBack}>Back</button><button className="primary" onClick={() => setWeek(0)}>Start</button></div></>}
          {week >= 0 && <p className="figure" aria-live={asking || over ? "polite" : "off"}>{rupees(worth)}</p>}
          {asking && <><div className="stakes long"><button onClick={() => choose("sell")}>Sell it all</button><button onClick={() => choose("hold")}>Leave it</button><button onClick={() => choose("add")}>Add {rupees(TOP_UP)} more</button></div><OwnChoice key={moves.length} topic="crash" advisor={advisor} yes="Yes, do that" onPick={(option) => choose(CRASH_MOVES[option!][0])} /></>}
          {over && <div role="status"><p className="lead">You put in {rupees(result.put)} and ended with {rupees(result.end)}. Next time, the ending could be different.</p><div className="nav"><button className="primary" onClick={() => onDone(moves)}>Done</button></div></div>}
        </div>
        <svg className="fall" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Share prices are at ${Math.round(price * 100)}% of where they started`}>
          <line x1="10" x2={W - 10} y1={y(1)} y2={y(1)} strokeDasharray="5 7" /><text x={W - 10} y={y(1) - 9} textAnchor="end">Where you started</text>
          {week > 0 && <path d={line} />}{week >= 0 && <circle cx={x(week)} cy={y(price)} r="8" />}
        </svg>
      </div>
    </section>
  );
}
