"use client";

import { useState } from "react";
import { isReliedOn, isUneven, moneyOf, spendingOf, suggestedMonths } from "../../lib/household";
import { clamp, roundTo, rupees, shortRupees } from "../../lib/money";
import type { Player } from "../../lib/types";
import Art from "../art";
import { Nav, OwnFigures, Title } from "../parts";
import type { Advisor } from "../use-advisor";

export default function Safety({ player, advisor, onDone, onBack }: { player: Player; advisor: Advisor; onDone: (months: number) => void; onBack: () => void }) {
  const suggested = suggestedMonths(player.answers);
  const [months, setMonths] = useState(player.safetyMonths ?? suggested);
  const money = moneyOf(player);
  const target = roundTo(months * spendingOf(money), 1_000);
  const why = suggested === 3 ? "Three months is a common start." : isUneven(player.answers) && isReliedOn(player.answers) ? "Six may suit you, because your income can go up and down and your family relies on it." : isUneven(player.answers) ? "Six may suit you, because your income can go up and down." : "Six may suit you, because your family relies on your income.";
  return (
    <section className="ask">
      <div className="ask-body">
        <Title>First, some safety money</Title>
        <p className="lead">It’s money kept aside for a job loss, a hospital bill or a late salary.</p>
        <h2 id="how">How many months of spending would help you sleep well?</h2>
        <div className="chips" role="group" aria-labelledby="how">
          {[1, 3, 6].map((m) => <button key={m} className={months === m ? "on" : ""} aria-pressed={months === m} onClick={() => setMonths(m)}>{m} {m === 1 ? "month" : "months"}</button>)}
          <span className={[1, 3, 6].includes(months) ? "stepper" : "stepper on"}><button aria-label="Fewer months" disabled={months <= 1} onClick={() => setMonths(clamp(months - 1, 1, 24))}>−</button><span aria-live="polite">{months}</span><button aria-label="More months" disabled={months >= 24} onClick={() => setMonths(clamp(months + 1, 1, 24))}>+</button></span>
        </div>
        <OwnFigures topic="safety" hint="4 mahine kaafi hai" advisor={advisor} onUse={(f) => setMonths(f.months!)} />
        <p className="soft">{why}</p>
        <div className="box total" aria-live="polite">
          <p><span>{months} {months === 1 ? "month" : "months"} of your spending</span><b>{rupees(target)}</b></p>
          <div className="bar tall"><i style={{ width: `${clamp((money.savings / Math.max(1, target)) * 100)}%` }} /></div>
          <p className="soft">{money.savings >= target ? "You already have this. Well done." : `You have ${shortRupees(money.savings)} of it already.`}</p>
        </div>
        <Nav onBack={onBack} onNext={() => onDone(months)} />
      </div>
      <Art of="jar" />
    </section>
  );
}
