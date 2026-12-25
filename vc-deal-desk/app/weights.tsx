import type { Step } from "../lib/learn";
import { CRITERION } from "../lib/rules";
import { CRITERIA, type Criterion } from "../lib/types";
import { percent } from "./bits";
import type { DeskState } from "./use-desk";

/** The biggest rise and fall in one step. */
function moves(step: Step) {
  const by = CRITERIA.map((c) => ({ c, d: step.after[c] - step.before[c] })).sort((a, b) => b.d - a.d);
  const real = (m: { d: number }) => Math.abs(m.d) >= 0.004;
  return { up: real(by[0]) ? by[0] : null, down: real(by[by.length - 1]) ? by[by.length - 1] : null };
}
const points = (d: number) => `${Math.abs(d * 100).toFixed(1)} points`;

function reason(step: Step) {
  const { up, down } = moves(step);
  const { pick, reason } = step.choice;
  const name = (c: Criterion) => CRITERION[c].short;
  if (reason && up) return `You said ${name(reason)} decided it, so it counts for ${points(up.d)} more.`;
  const parts = [up && `It is ${pick ? "stronger" : "weaker"} than similar decks on ${name(up.c)}, so that counts for ${points(up.d)} more.`, down && `It is ${pick ? "weaker" : "stronger"} on ${name(down.c)}, so that counts for ${points(down.d)} less.`].filter(Boolean);
  return parts.join(" ") || "Nothing moved, because there was no clear difference from similar decks.";
}

export function Weights({ desk }: { desk: DeskState }) {
  return (
    <>
      <header className="head">
        <h1>What counts for me</h1>
      </header>
      <p className="lead">All seven start equal. Each time you invite or pass, the weights shift a little towards what you seem to care about. Drag one to set it yourself.</p>
      <div className="weights">
        <div>
          {CRITERIA.map((c) => (
            <div key={c} className="weight">
              <label htmlFor={`w-${c}`}>
                <b>{CRITERION[c].name}</b>
                <span className="soft">{CRITERION[c].asks}</span>
              </label>
              <input id={`w-${c}`} type="range" min={0} max={40} value={percent(desk.weights[c])} aria-valuetext={`${percent(desk.weights[c])} percent`} onChange={(e) => desk.set({ pins: { ...desk.pins, [c]: Number(e.target.value) / 100 } })} />
              <output htmlFor={`w-${c}`}>{percent(desk.weights[c])}%</output>
              {desk.pins[c] !== undefined && (
                <button
                  className="link"
                  onClick={() => {
                    const { [c]: _, ...pins } = desk.pins;
                    desk.set({ pins });
                  }}
                >
                  Set by you. Let it learn again
                </button>
              )}
            </div>
          ))}
        </div>
        <div>
          <h2>Why they moved</h2>
          {desk.steps.length === 0 && <p className="soft">Nothing yet. Invite a founder or pass on one, and every change will be explained here.</p>}
          <ol className="lessons">
            {[...desk.steps].reverse().map((step) => (
              <li key={step.choice.deal}>
                <b>
                  {step.choice.pick ? "Said yes to" : "Passed on"} {desk.scored.find((s) => s.id === step.choice.deal)?.name}
                </b>
                <p>{reason(step)}</p>
                <button className="link" onClick={() => desk.undo(step.choice.deal)}>
                  Don’t learn from this
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}
