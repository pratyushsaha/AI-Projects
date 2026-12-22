"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { traceFor } from "../lib/profile";
import type { StepInput } from "../lib/steps";
import type { Player, Trace } from "../lib/types";
import Board from "./board";
import Panel, { type Entry } from "./panel";
import Boxes from "./stages/boxes";
import Goals from "./stages/goals";
import Life from "./stages/life";
import Nerves from "./stages/nerves";
import Patience from "./stages/patience";
import Result from "./stages/result";
import { useAdvisor } from "./use-advisor";

type Stage = "intro" | "boxes" | "patience" | "nerves" | "goals" | "life" | "result";
const PART: Record<StepInput["step"], string> = { question: "Goals", mismatch: "Result", explain: "Plan", pushback: "Your push-back" };
const fresh = (seed: number): Player => ({ seed, boxes: 0, patience: [false, false, false, false, false], often: [0, 0, 0, 0, 0, 0], seldom: [0, 0], answers: [], decisions: {}, reason: null });

/** Everything lives in memory. Closing the page clears it. */
export default function Game() {
  const [stage, setStage] = useState<Stage>("intro");
  const [player, setPlayer] = useState<Player>(() => fresh(1));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [thinking, setThinking] = useState(false);
  const advisor = useAdvisor();
  const main = useRef<HTMLElement>(null);
  const said = useRef(new Set<string>());

  const log = useCallback((part: string, entry: Trace) => setEntries((list) => [...list, { part, ...entry }]), []);
  const askLive = advisor.ask;
  const ask = useCallback(
    async (input: StepInput) => {
      setThinking(true);
      const advice = await askLive(input);
      setThinking(false);
      const part = PART[input.step];
      if (advice.rejected) log(part, { by: "Rule", text: `Rejected the AI's reply because ${advice.rejected}.` });
      else if (advice.reason && !said.current.has(advice.reason)) {
        said.current.add(advice.reason);
        log(part, { by: "Rule", text: `${advice.reason}, so you see prewritten text instead.` });
      }
      const what = { question: "Chose the next question", mismatch: "Asked about the mismatch", explain: "Explained the plan", pushback: "Answered you" }[input.step];
      log(part, { by: advice.by, text: `${what}. ${advice.why}` });
      return advice;
    },
    [askLive, log],
  );

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    main.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [stage]);

  const start = () => {
    const asked = Number(new URLSearchParams(window.location.search).get("seed"));
    const seed = Number.isInteger(asked) && asked > 0 && asked < 4294967296 ? asked : crypto.getRandomValues(new Uint32Array(1))[0];
    advisor.reset();
    said.current.clear();
    setEntries([]);
    setPlayer(fresh(seed));
    setStage("boxes");
  };
  const update = (change: Partial<Player>) => setPlayer((p) => ({ ...p, ...change }));
  const toLife = useCallback(() => setStage("life"), []);

  if (stage === "intro") {
    return (
      <main ref={main} className="intro">
        <div>
          <p className="brand">Nerve check</p>
          <h1 tabIndex={-1}>How much risk can you really take?</h1>
          <p className="lead">Most investing apps ask, then believe you. Here you play three quick experiments and ten simulated years of money, and see whether your choices match your answers.</p>
          <button className="primary" onClick={start}>Start playing</button>
          <p className="note">About 7 minutes. No sign-up, and nothing to type.</p>
          <details>
            <summary>What happens to my answers?</summary>
            <p>They stay in this browser tab and disappear when you close it. When live AI is on, your choices and scores are sent to Anthropic&apos;s API to write the replies, without your name. The game never asks about your real finances.</p>
          </details>
          <p className="note">For learning only. This is not financial advice or a psychological assessment, and all salaries, loans and markets are made up.</p>
        </div>
        <Board month={-1} />
      </main>
    );
  }

  return (
    <div className="play">
      <main ref={main}>
        {stage === "boxes" && <Boxes seed={player.seed} onDone={(boxes) => { update({ boxes }); log("Experiments", traceFor({ ...player, boxes }).boxes); setStage("patience"); }} />}
        {stage === "patience" && <Patience onDone={(patience) => { update({ patience }); log("Experiments", traceFor({ ...player, patience }).patience); setStage("nerves"); }} />}
        {stage === "nerves" && <Nerves seed={player.seed} onDone={(often, seldom) => { update({ often, seldom }); log("Experiments", traceFor({ ...player, often, seldom }).nerves); void advisor.start(); setStage("goals"); }} />}
        {stage === "goals" && <Goals player={player} ask={ask} log={log} onAnswer={(topic, option) => setPlayer((p) => ({ ...p, answers: [...p.answers, { topic, option }] }))} onDone={toLife} />}
        {stage === "life" && <Life player={player} log={log} onDecide={(decisions) => update({ decisions })} onDone={() => setStage("result")} />}
        {stage === "result" && <Result player={player} ask={ask} log={log} onReason={(reason) => update({ reason })} onAgain={start} />}
      </main>
      <Panel entries={entries} thinking={thinking} />
    </div>
  );
}
