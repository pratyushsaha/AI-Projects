"use client";

import { useEffect, useState } from "react";
import { bombAt, bombPayout, PER_BOX } from "../../lib/experiments";
import { rupees } from "../../lib/money";
import { OwnFigures, Title } from "../parts";
import type { Advisor } from "../use-advisor";

export default function Boxes({ seed, advisor, onDone, onBack }: { seed: number; advisor: Advisor; onDone: (boxes: number) => void; onBack: () => void }) {
  const [opened, setOpened] = useState(0);
  const [phase, setPhase] = useState<"ready" | "running" | "stopped">("ready");
  const [typed, setTyped] = useState(40);
  const bomb = bombAt(seed);

  useEffect(() => {
    if (phase !== "running") return;
    const timer = setInterval(() => setOpened((n) => Math.min(100, n + 1)), 170);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => { if (opened === 100) setPhase("stopped"); }, [opened]);

  const lost = opened >= bomb;
  return (
    <section className="play">
      <div className="play-in two">
        <div>
          <Title>{phase === "stopped" ? (lost ? "Gone!" : "You kept it") : "Stop in time"}</Title>
          {phase === "ready" && <><p className="lead">Each box adds {rupees(PER_BOX)}. One of the 100 hides a bomb, and if you’ve opened it, you lose it all. You only find out after you stop.</p>
            <div className="nav"><button onClick={onBack}>Back</button><button className="primary" onClick={() => setPhase("running")}>Start opening</button></div>
            <OwnFigures topic="boxes" label="Type how many to open" hint="Any number, 0 se 100" advisor={advisor} yes="Yes, open them" onUse={(f) => { setOpened(f.boxes!); setPhase("stopped"); }} />
            <details><summary>Rather pick a number?</summary><label htmlFor="count">Open <b>{typed}</b> boxes</label><input id="count" type="range" min={0} max={100} value={typed} style={{ "--at": `${typed}%` } as React.CSSProperties} onChange={(e) => setTyped(Number(e.target.value))} /><button onClick={() => { setOpened(typed); setPhase("stopped"); }}>Open {typed}</button></details></>}
          {phase === "running" && <><p className="figure">{rupees(opened * PER_BOX)}</p><button className="primary stop" onClick={() => setPhase("stopped")}>Stop now</button></>}
          {phase === "stopped" && <div role="status"><p className="figure">{rupees(bombPayout(seed, opened))}</p><p className="lead">The bomb was in box {bomb}, and you opened {opened}.</p><div className="nav"><button className="primary" onClick={() => onDone(opened)}>Done</button></div></div>}
        </div>
        <div className="boxes" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => i + 1).map((n) => <span key={n} className={phase === "stopped" && n === bomb ? "bomb" : n <= opened ? "open" : ""} />)}</div>
      </div>
    </section>
  );
}
