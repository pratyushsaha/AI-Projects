"use client";

import { ArrowLeft, ArrowRight, Check, Code2, RotateCcw, Sparkles, UserRound, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { rupees } from "../lib/money";
import type { Item, Mode, SignOff } from "./labels";
import { stepsFor, treeFor, type Kind, type TreeNode } from "./steps";

const KIND_ICON = { Code: Code2, "Claude agent": Sparkles, "Stand-in": Code2, Person: UserRound } satisfies Record<Kind, unknown>;
type Line = { key: string; d: string; state: string };

type Props = {
  ref: React.Ref<HTMLElement>;
  items: Item[];
  item: Item;
  mode: Mode;
  signOff?: SignOff;
  onSelect: (ref: string) => void;
  onSign: (choice: SignOff["choice"] | null) => void;
};

export default function Workflow({ ref, items, item, mode, signOff, onSelect, onSign }: Props) {
  const steps = stepsFor(item, mode, signOff);
  const tree = treeFor(steps, item, signOff);
  const [at, setAt] = useState(0);
  const [reached, setReached] = useState(0);
  const [working, setWorking] = useState(false);
  const last = steps.length - 1;
  const step = steps[at];

  const board = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  // A stage shows that it is working only the first time you reach it.
  useEffect(() => {
    if (!working) return;
    const t = setTimeout(() => setWorking(false), 1100);
    return () => clearTimeout(t);
  }, [working]);

  const go = (to: number) => {
    setWorking(to > reached && steps[to].kind !== "Person");
    setReached(Math.max(reached, to));
    setAt(to);
    requestAnimationFrame(() => board.current?.querySelector(`[data-node="${steps[to].id}"]`)?.scrollIntoView({ block: window.matchMedia("(max-width: 860px)").matches ? "start" : "nearest" }));
  };
  const settled = (index: number) => index < reached || (index === reached && !working);

  const stateOf = (n: TreeNode) => {
    if (n.step !== undefined) return n.step === at && working ? "working" : n.step <= reached ? "done" : "waiting";
    if (n.settledBy === Infinity || !settled(n.settledBy)) return "waiting";
    return n.onPath ? "done" : "unused";
  };
  const states = new Map(tree.rows.flat().map((n) => [n.id, stateOf(n)]));

  const draw = () => {
    const root = board.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const box = (id: string) => root.querySelector(`[data-node="${id}"]`)?.getBoundingClientRect();
    const next = tree.edges.flatMap(([from, to]) => {
      const a = box(from);
      const b = box(to);
      if (!a || !b) return [];
      const [x1, y1, x2, y2] = [a.left + a.width / 2 - origin.left, a.bottom - origin.top, b.left + b.width / 2 - origin.left, b.top - origin.top].map(Math.round);
      const ends = [states.get(from), states.get(to)];
      const state = ends.includes("waiting") ? "waiting" : ends.includes("unused") ? "unused" : "done";
      return [{ key: `${from}-${to}`, d: `M${x1} ${y1}V${y2 - 14}H${x2}V${y2}`, state }];
    });
    // Lit lines go last, so they sit on top where branches share a path.
    next.sort((a, b) => Number(a.state === "done") - Number(b.state === "done"));
    setLines((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  };
  const latestDraw = useRef(draw);
  latestDraw.current = draw;
  useLayoutEffect(() => latestDraw.current());
  const watch = useCallback((el: HTMLDivElement | null) => {
    board.current = el;
    if (!el) return;
    const observer = new ResizeObserver(() => latestDraw.current());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const KindIcon = KIND_ICON[step.kind];
  const StepIcon = step.icon;
  const rowOf = (id: string) => tree.rows.findIndex((row) => row.some((n) => n.id === id));
  return (
    <section className="flow" ref={ref} aria-label="Watch the agents work">
      <div className="flow-top">
        <div>
          <h2>Watch the agents work</h2>
          <p>{mode === "claude" ? "Follow one gap from the raw files to your decision. Three Claude agents each do one job, and code checks them." : "The same path, with a stand-in for Claude. The rules do not change."}</p>
        </div>
        <label>
          <span>Gap</span>
          <select value={item.gap.ref} onChange={(e) => onSelect(e.target.value)}>
            {items.map(({ gap }) => (
              <option key={gap.ref} value={gap.ref}>
                {rupees(gap.impact)}: {gap.headline}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="legend" aria-label="Who does each stage">
        <li>
          <Code2 aria-hidden /> Code
        </li>
        <li className="ai">
          {mode === "claude" ? <Sparkles aria-hidden /> : <Code2 aria-hidden />} {mode === "claude" ? "Claude agent" : "Stand-in"}
        </li>
        <li>
          <UserRound aria-hidden /> Person
        </li>
      </ul>

      <div className="board" ref={watch} style={{ "--rows": tree.rows.length } as React.CSSProperties}>
        <svg className="lines" aria-hidden>
          {lines.map((l) => (
            <path key={l.key} d={l.d} className={l.state} />
          ))}
        </svg>
        {tree.rows.map((row, r) => (
          <div className="tree-row" key={r} style={{ "--row": r + 1, "--order": r * 2 } as React.CSSProperties}>
            {row.map((n) => {
              const Icon = n.icon;
              const state = states.get(n.id);
              if (n.step === undefined)
                return (
                  <div key={n.id} data-node={n.id} className={`leaf ${state}`}>
                    <Icon aria-hidden />
                    <span>
                      {n.label}
                      {state === "unused" && <span className="sr-only"> (not used)</span>}
                    </span>
                  </div>
                );
              const s = steps[n.step];
              return (
                <button key={n.id} data-node={n.id} className={`stage ${state} ${s.kind === "Claude agent" ? "ai" : ""}`} aria-current={n.step === at ? "step" : undefined} onClick={() => go(n.step!)}>
                  <Icon aria-hidden />
                  <span>
                    <strong>
                      {n.step + 1}. {s.name}
                    </strong>
                    <small>{state === "waiting" ? s.kind : state === "working" ? "Working" : s.outcome}</small>
                  </span>
                </button>
              );
            })}
          </div>
        ))}

        <article className="step-panel" style={{ "--order": rowOf(step.id) * 2 + 1 } as React.CSSProperties}>
          <div className="panel-body" key={step.id} tabIndex={0} role="region" aria-label={step.name}>
            <header>
              <StepIcon aria-hidden />
              <div>
                <p className={`kind ${step.kind === "Claude agent" ? "ai" : ""}`}>
                  <KindIcon aria-hidden /> Stage {at + 1} of {steps.length}, {step.kind}
                </p>
                <h3>{step.name}</h3>
              </div>
            </header>
            <h4>What it does</h4>
            <p>{step.does}</p>
            <h4>Why it&apos;s here</h4>
            <p>{step.why}</p>
            <h4>What happened for this gap</h4>
            {working ? <p className="doing">{step.doing}</p> : <div className="answer">{step.happened}</div>}
            {step.instructions && !working && (
              <details>
                <summary>Instructions given to this agent</summary>
                <pre tabIndex={0}>{step.instructions}</pre>
              </details>
            )}
            {step.received && !working && (
              <details>
                <summary>Exactly what it received</summary>
                <pre tabIndex={0}>{step.received}</pre>
              </details>
            )}
          </div>
          <footer>
            {at > 0 && (
              <button onClick={() => go(at - 1)}>
                <ArrowLeft aria-hidden /> Back
              </button>
            )}
            {at < last && (
              <button className="primary" disabled={working} onClick={() => go(at + 1)}>
                <span>
                  Continue<span className="next-name"> to {steps[at + 1].name}</span>
                </span>{" "}
                <ArrowRight aria-hidden />
              </button>
            )}
            {step.id === "decide" && !signOff && (
              <>
                <button className="primary" onClick={() => onSign("approved")}>
                  <Check aria-hidden /> Approve
                </button>
                <button onClick={() => onSign("rejected")}>
                  <X aria-hidden /> Reject
                </button>
              </>
            )}
            {step.id === "decide" && signOff && <button onClick={() => onSign(null)}>Undo</button>}
            {at === last && (step.id !== "decide" || signOff) && (
              <button
                onClick={() => {
                  setReached(0);
                  setAt(0);
                }}
              >
                <RotateCcw aria-hidden /> Start again
              </button>
            )}
          </footer>
        </article>
      </div>
      <p className="sr-only" role="status">
        Stage {at + 1} of {steps.length}, {step.name}: {working ? "working" : step.outcome}
      </p>
      {mode === "claude" && <p className="flow-note">Claude&apos;s answers come from a saved run, so the short pauses are for effect.</p>}
    </section>
  );
}
