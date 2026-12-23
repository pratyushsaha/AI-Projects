"use client";

import { useEffect, useMemo, useState } from "react";
import { evidenceFor, type Moment, needs, WANTED } from "../../lib/insights";
import { rupees } from "../../lib/money";
import type { Player } from "../../lib/types";
import type { Noticed } from "../use-advisor";

export type Notice = (player: Player, moment: Moment) => Promise<Noticed>;

/** Insights about this player, each with the evidence behind it so they can judge it for themselves. */
export default function Insights({ player, moment, title, notice }: { player: Player; moment: Moment; title: string; notice: Notice }) {
  const [noticed, setNoticed] = useState<Noticed | null>(null);
  const evidence = useMemo(() => new Map(evidenceFor(player, moment).map((e) => [e.id, e.text])), [player, moment]);
  useEffect(() => {
    let current = true;
    void notice(player, moment).then((n) => current && setNoticed(n));
    return () => { current = false; };
  }, [player, moment, notice]);

  return (
    <section className="insights">
      <h2>{title}</h2>
      <div aria-live="polite">
        {!noticed && <p className="note">{WANTED[moment] > 1 ? "Looking back at everything you did" : "Putting your answers together"}</p>}
        {noticed && (
          <ul className={noticed.insights.length > 1 ? "many" : ""}>
            {noticed.insights.map((x) => (
              <li key={x.title}>
                <h3>{x.title}</h3>
                <p>{x.text}</p>
                <div className="based">
                  <p>{noticed.by === "AI" && <b className="by AI">AI</b>} {noticed.by === "AI" ? "Based on" : "Worked out from"}</p>
                  <ul>{x.based_on.flatMap((id) => (evidence.has(id) ? [<li key={id}>{evidence.get(id)}</li>] : []))}</ul>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Both goals against one month, before any plan exists. */
export function Together({ player, children }: { player: Player; children: React.ReactNode }) {
  const n = needs(player);
  return (
    <>
      <h1 tabIndex={-1}>Your two goals, side by side</h1>
      <dl className="figures">
        <div><dt>{n.goals.short.name}, each month for {n.goals.short.months / 12} years</dt><dd>{rupees(n.short)}</dd></div>
        <div><dt>{n.goals.long.name}, each month for {n.goals.long.months / 12} years</dt><dd>{rupees(n.long)}</dd></div>
        <div><dt>Both together</dt><dd>{rupees(n.both)}</dd></div>
        <div><dt>Left over in your month today</dt><dd>{rupees(n.spare)}</dd></div>
      </dl>
      {children}
    </>
  );
}
