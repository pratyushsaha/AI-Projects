"use client";

import { useState } from "react";
import { NOW, patienceState } from "../../lib/experiments";
import { rupees } from "../../lib/money";

export default function Patience({ onDone }: { onDone: (choices: boolean[]) => void }) {
  const [choices, setChoices] = useState<boolean[]>([]);
  const { offer } = patienceState(choices);
  const choose = (wait: boolean) => {
    const next = [...choices, wait];
    if (next.length === 5) onDone(next);
    else setChoices(next);
  };
  return (
    <section className="stage">
      <p className="step">Experiment 2 of 3: patience</p>
      <h1 tabIndex={-1}>Now, or more later?</h1>
      <p>Imagine both are certain, and prices stay the same. Which would you take?</p>
      <div className="versus">
        <button onClick={() => choose(false)}><span>Today</span><strong>{rupees(NOW)}</strong></button>
        <button onClick={() => choose(true)}><span>In 12 months</span><strong>{rupees(offer)}</strong></button>
      </div>
      <p className="count" role="status">Choice {choices.length + 1} of 5. The later amount changes with each answer.</p>
    </section>
  );
}
