"use client";

import { useEffect, useState } from "react";
import { bombAt, bombPayout, PER_BOX } from "../../lib/experiments";
import { rupees } from "../../lib/money";

export default function Boxes({ seed, onDone }: { seed: number; onDone: (boxes: number) => void }) {
  const [opened, setOpened] = useState(0);
  const [phase, setPhase] = useState<"ready" | "running" | "stopped">("ready");
  const [typed, setTyped] = useState(40);
  const bomb = bombAt(seed);

  useEffect(() => {
    if (phase !== "running") return;
    const timer = setInterval(() => setOpened((n) => Math.min(100, n + 1)), 170);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (opened === 100) setPhase("stopped");
  }, [opened]);

  const hit = opened >= bomb;
  return (
    <section className="stage two">
      <div>
        <p className="step">Experiment 1 of 3: risk</p>
        <h1 tabIndex={-1}>Stop before the bomb</h1>
        <p>Boxes open one by one, and each adds {rupees(PER_BOX)} of pretend money. One of the 100 hides a bomb. You only find out where it was after you stop. If you opened it, you lose everything.</p>
        {phase === "ready" && (
          <div className="actions">
            <button className="primary" onClick={() => setPhase("running")}>Start opening boxes</button>
            <details>
              <summary>Prefer to pick a number?</summary>
              <label htmlFor="box-count">Boxes to open: <b>{typed}</b></label>
              <input id="box-count" type="range" min={0} max={100} value={typed} onChange={(e) => setTyped(Number(e.target.value))} />
              <button onClick={() => { setOpened(typed); setPhase("stopped"); }}>Open {typed}</button>
            </details>
          </div>
        )}
        {phase === "running" && (
          <div className="actions">
            <p className="big">{rupees(opened * PER_BOX)}</p>
            <button className="primary stop" onClick={() => setPhase("stopped")}>Stop now</button>
          </div>
        )}
        {phase === "stopped" && (
          <div className="actions" role="status">
            <p className="big">{rupees(bombPayout(seed, opened))}</p>
            <p>{hit ? `The bomb was in box ${bomb}. You opened ${opened}, so it is all gone.` : `The bomb was in box ${bomb}. You stopped at ${opened} and keep the money.`} Only where you stopped counts, not your luck.</p>
            <button className="primary" onClick={() => onDone(opened)}>Next experiment</button>
          </div>
        )}
      </div>
      <div className="boxes" aria-hidden="true">
        {Array.from({ length: 100 }, (_, i) => {
          const n = i + 1;
          const isBomb = phase === "stopped" && n === bomb;
          return <span key={n} className={isBomb ? "bomb" : n <= opened ? "open" : ""}>{isBomb ? <svg viewBox="0 0 24 24"><circle cx="11" cy="14" r="8" /><path d="M16 8l3-3m0 0l3-1m-3 1l1-3" /></svg> : null}</span>;
        })}
      </div>
    </section>
  );
}
