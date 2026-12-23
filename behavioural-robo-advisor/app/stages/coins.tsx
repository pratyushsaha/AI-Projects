"use client";

import { useState } from "react";
import { DOWN, STAKE, turnResults, UP } from "../../lib/experiments";
import { rupees } from "../../lib/money";
import type { Player } from "../../lib/types";
import { OwnFigures, Title } from "../parts";
import type { Advisor } from "../use-advisor";

type Try = Player["games"]["coins"][number];
type Share = Try["often"][number];
const SHARES: Share[] = [0, 25, 50, 75, 100];
const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;
const signed = (n: number) => (n > 0 ? `+${rupees(n)}` : n < 0 ? rupees(n) : "No change");

const ending = (n: number) => (n === 0 ? "You ended level" : `You ended ${rupees(Math.abs(n))} ${n > 0 ? "up" : "down"}`);

/** Four single turns, then six turns seen three at a time. */
export default function Coins({ seed, advisor, onDone, onBack }: { seed: number; advisor: Advisor; onDone: (result: Try) => void; onBack: () => void }) {
  const [often, setOften] = useState<Share[]>([]);
  const [seldom, setSeldom] = useState<Share[]>([]);
  const [gains, setGains] = useState<number[]>([]);
  const second = often.length === 4;
  const over = seldom.length === 2;
  const play = (share: Share) => {
    const bet = (STAKE * share) / 100;
    if (!second) {
      setGains([...gains, bet * turnResults(seed, "often")[often.length]]);
      setOften([...often, share]);
    } else {
      setGains([...gains, turnResults(seed, "seldom").slice(seldom.length * 3, seldom.length * 3 + 3).reduce((sum, r) => sum + bet * r, 0)]);
      setSeldom([...seldom, share]);
    }
  };
  const biggest = Math.max(...gains.map(Math.abs), 1);
  return (
    <section className="play">
      <div className="play-in two">
        <div>
          <Title>{over ? ending(gains.reduce((a, b) => a + b, 0)) : second ? "Now three turns at once" : "Up or down"}</Title>
          {over ? <div className="nav"><button className="primary" onClick={() => onDone({ often, seldom })}>Done</button></div> : (
            <>
              <p className="lead">{second ? "The odds are the same. You choose once, and see the result of three turns together." : `You get ${rupees(STAKE)} each turn. What you put in has an even chance of gaining ${pct(UP)} or losing ${pct(DOWN)}.`}</p>
              <h2>{second ? `Put into each of the next 3 turns` : `Turn ${often.length + 1} of 4: how much goes in?`}</h2>
              <div className="stakes">{SHARES.map((s) => <button key={s} onClick={() => play(s)}>{s ? rupees((STAKE * s) / 100) : "Nothing"}</button>)}</div>
              <OwnFigures key={gains.length} topic="stake" hint="Any amount or share, jo theek lage" advisor={advisor} yes="Yes, play it" onUse={(f) => play(f.stake !== undefined ? Math.round((f.stake / STAKE) * 100) : f.stake_share!)} />
              {!gains.length && <div className="nav"><button onClick={onBack}>Back</button></div>}
            </>
          )}
        </div>
        <ol className="gains" role="log" aria-label="Results">{Array.from({ length: 6 }, (_, i) => gains[i]).map((g, i) => <li key={i} className={g === undefined ? "" : g > 0 ? "up" : g < 0 ? "down" : "flat"}><span>{i < 4 ? `Turn ${i + 1}` : `Three turns`}</span><i style={{ width: `${g === undefined ? 0 : Math.max(2, (Math.abs(g) / biggest) * 100)}%` }} /><b>{g === undefined ? "" : signed(g)}</b></li>)}</ol>
      </div>
    </section>
  );
}
