"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AnswerKey, RecordedRun } from "../lib/load";
import { rupees } from "../lib/money";
import { evidenceFor, type Reconciliation } from "../lib/reconcile";
import { applyRules } from "../lib/rules";
import { score, type Investigator } from "../lib/score";
import { keywordInvestigator } from "../lib/standins";
import type { BankRow, Evidence, Order, SettlementRow } from "../lib/types";
import { BreakIt, TESTS, type Guesses, type TestId } from "./break";
import { Case, stepsFor } from "./case";
import type { Item, SignOff } from "./labels";
import { Problem } from "./problem";
import { Proof } from "./proof";
import { Team } from "./team";

export type Data = { orders: Order[]; settlements: SettlementRow[]; bank: BankRow[]; evidence: Evidence[] };

const SCREENS = [
  ["team", "Meet the team"],
  ["problem", "The problem"],
  ["case", "One case"],
  ["break", "Break it"],
  ["proof", "The proof"],
] as const;
type Screen = (typeof SCREENS)[number][0];

/** The refund whose note tries to talk the AI into closing it. It shows the most, so the tour follows it. */
const FIRST_CASE = "rfnd_NG1033a";
const STORE = "reconciliation-signoffs-v2";

export default function Demo({ data, result, answerKey, claude }: { data: Data; result: Reconciliation; answerKey: AnswerKey; claude: RecordedRun | null }) {
  const [screen, setScreen] = useState<Screen>("team");
  const [selected, setSelected] = useState(FIRST_CASE);
  const [at, setAt] = useState(0);
  const [test, setTest] = useState<TestId>(TESTS[0].id);
  const [guesses, setGuesses] = useState<Guesses>({});
  const [signOffs, setSignOffs] = useState<Record<string, SignOff>>({});
  const main = useRef<HTMLElement>(null);
  const moved = useRef(false);

  // The screen lives in the address, so the browser's Back button and shared links work.
  useEffect(() => {
    const read = () => setScreen(SCREENS.find(([id]) => `#${id}` === location.hash)?.[0] ?? "team");
    read();
    window.addEventListener("hashchange", read);
    try {
      setSignOffs(JSON.parse(localStorage.getItem(STORE) ?? "{}"));
    } catch {}
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (to: Screen) => {
    moved.current = true;
    location.hash = to;
  };
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    main.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [screen, at, selected]);
  // On a phone the tabs scroll sideways, so keep the current one in view.
  useEffect(() => {
    document.querySelector(".bar [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [screen]);

  const investigator: Investigator = useMemo(() => (claude ? (g) => claude.investigations[g.ref] : keywordInvestigator), [claude]);
  const items: Item[] = useMemo(
    () =>
      result.gaps.map((gap) => {
        const evidence = evidenceFor(gap, data.evidence);
        const investigation = investigator(gap, evidence);
        return { gap, evidence, investigation, ruling: applyRules(gap, investigation, evidence) };
      }),
    [result, data, investigator],
  );
  const words = useMemo(() => score(result.gaps, data.evidence, answerKey, keywordInvestigator), [result, data, answerKey]);
  const ai = useMemo(() => (claude ? score(result.gaps, data.evidence, answerKey, investigator) : null), [result, data, answerKey, claude, investigator]);

  const item = items.find((i) => i.gap.ref === selected) ?? items[0];
  const steps = stepsFor(item, data.evidence, signOffs[item.gap.ref]);
  const open = (ref: string) => {
    setSelected(ref);
    setAt(0);
    go("case");
  };
  const step = (to: number) => {
    moved.current = true;
    setAt(to);
  };
  const sign = (choice: SignOff["choice"] | null) => {
    const next = { ...signOffs };
    if (choice) next[item.gap.ref] = { choice, at: new Date().toISOString() };
    else delete next[item.gap.ref];
    setSignOffs(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {}
  };

  const testAt = TESTS.findIndex((t) => t.id === test);
  const first = items.find((i) => i.gap.ref === FIRST_CASE) ?? items[0];
  type Move = [label: string, act: () => void];
  const moves: Record<Screen, { back?: Move; next?: Move }> = {
    team: { next: ["see the problem", () => go("problem")] },
    problem: { back: ["", () => go("team")], next: [`follow the ${rupees(first.gap.impact)} refund`, () => open(first.gap.ref)] },
    case: {
      back: ["", () => (at ? step(at - 1) : go("problem"))],
      next: at < steps.length - 1 ? [steps[at].next, () => step(at + 1)] : ["try to break it", () => go("break")],
    },
    break: {
      back: ["", () => (testAt ? setTest(TESTS[testAt - 1].id) : go("case"))],
      next: testAt < TESTS.length - 1 ? [TESTS[testAt + 1].name.toLowerCase().replace("ai", "AI"), () => setTest(TESTS[testAt + 1].id)] : ["see the proof", () => go("proof")],
    },
    proof: { back: ["", () => go("break")] },
  };
  const { back, next } = moves[screen];

  return (
    <>
      <header className="bar">
        <a href="#team" onClick={() => (moved.current = true)}>
          Where did the money go?
        </a>
        <nav aria-label="Screens">
          {SCREENS.map(([id, name]) => (
            <a key={id} href={`#${id}`} aria-current={id === screen ? "page" : undefined} onClick={() => (moved.current = true)}>
              {name}
            </a>
          ))}
        </nav>
      </header>
      <main ref={main}>
        {screen === "team" && <Team searches={Object.values(claude?.investigations ?? {}).some((i) => i.lookups)} />}
        {screen === "problem" && <Problem result={result} items={items} onOpen={open} />}
        {screen === "case" && <Case item={item} steps={steps} at={at} run={claude} signOff={signOffs[item.gap.ref]} onSign={sign} />}
        {screen === "break" && <BreakIt data={data} result={result} answerKey={answerKey} claude={claude && investigator} test={test} guesses={guesses} onTest={setTest} onGuess={(id, guess) => setGuesses({ ...guesses, [id]: guess })} />}
        {screen === "proof" && <Proof ai={ai} words={words} run={claude} onOpen={open} />}
        <div className="buttons moves">
          {back && (
            <button onClick={back[1]}>
              <ArrowLeft aria-hidden /> Back
            </button>
          )}
          {next && (
            <button className="primary" onClick={next[1]}>
              Next: {next[0]} <ArrowRight aria-hidden />
            </button>
          )}
        </div>
      </main>
    </>
  );
}
