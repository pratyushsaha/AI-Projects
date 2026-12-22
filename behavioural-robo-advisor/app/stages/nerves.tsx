"use client";

import { useState } from "react";
import { DOWN, STAKE, turnResults, UP } from "../../lib/experiments";
import { rupees } from "../../lib/money";
import type { Player } from "../../lib/types";

type Share = Player["often"][number];
const SHARES: Share[] = [0, 25, 50, 75, 100];
const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;
const signed = (n: number) => (n > 0 ? `+${rupees(n)}` : rupees(n));

export default function Nerves({ seed, onDone }: { seed: number; onDone: (often: Share[], seldom: Share[]) => void }) {
  const [often, setOften] = useState<Share[]>([]);
  const [seldom, setSeldom] = useState<Share[]>([]);
  const [results, setResults] = useState<{ label: string; gain: number }[]>([]);
  const second = often.length === 6;
  const finished = seldom.length === 2;

  const invest = (share: Share) => {
    const bet = (STAKE * share) / 100;
    if (!second) {
      const gain = bet * turnResults(seed, "often")[often.length];
      setResults([...results, { label: `Turn ${often.length + 1}`, gain }]);
      setOften([...often, share]);
    } else {
      const i = seldom.length;
      const gain = turnResults(seed, "seldom").slice(i * 3, i * 3 + 3).reduce((sum, r) => sum + bet * r, 0);
      setResults([...(i === 0 ? [] : results), { label: `Turns ${i * 3 + 1} to ${i * 3 + 3}`, gain }]);
      setSeldom([...seldom, share]);
    }
  };

  return (
    <section className="stage two">
      <div>
        <p className="step">Experiment 3 of 3: nerves</p>
        <h1 tabIndex={-1}>{second ? "Now look less often" : "How much would you invest?"}</h1>
        <p>
          {second ? "The odds are the same, but you now choose for three turns at once and see only the combined result." : `Each turn you get ${rupees(STAKE)} of pretend money. Whatever you invest has an even chance of gaining ${pct(UP)} or losing ${pct(DOWN)}. You see the result every turn.`}
        </p>
        {finished ? (
          <div className="actions"><button className="primary" onClick={() => onDone(often, seldom)}>Set your goals</button></div>
        ) : (
          <fieldset className="shares">
            <legend>{second ? `Invest in each of turns ${seldom.length * 3 + 1} to ${seldom.length * 3 + 3}` : `Turn ${often.length + 1} of 6: invest`}</legend>
            {SHARES.map((s) => <button key={s} onClick={() => invest(s)}>{rupees((STAKE * s) / 100)}</button>)}
          </fieldset>
        )}
      </div>
      <ol className="results" role="log" aria-label="Results">
        {results.length === 0 && <li className="empty">Your results appear here.</li>}
        {results.map((r) => (
          <li key={r.label}><span>{r.label}</span><strong className={r.gain > 0 ? "up" : r.gain < 0 ? "down" : ""}>{r.gain === 0 ? "No change" : signed(r.gain)}</strong></li>
        ))}
      </ol>
    </section>
  );
}
