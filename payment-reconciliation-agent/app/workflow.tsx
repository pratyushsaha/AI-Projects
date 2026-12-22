"use client";

import { useEffect, useRef, useState } from "react";
import { rupees } from "../lib/money";
import { caseFile, CHECKER, checkerInput, DRAFTER, INVESTIGATOR, writerInput } from "../lib/prompts";
import { needsInvestigation, rulingBeforeDraft } from "../lib/rules";
import type { Ruling } from "../lib/types";
import { CAUSE, DECISION, SOURCE, type Item, type Mode, type SignOff } from "./labels";

type Kind = "Code" | "Claude" | "Stand-in" | "Person";
type Step = {
  name: string;
  kind: Kind;
  /** Shown while the step is running. */
  doing: string;
  /** One short line under the step's name once it has finished. */
  outcome: string;
  skipped?: boolean;
  answer: React.ReactNode;
  instructions?: string;
  received?: string;
};

/** Mistakes found by reading the saved Claude run by hand. The AI check passed both drafts. */
const KNOWN_MISSES: Record<string, string> = {
  pay_NG1009: "This check missed a mistake. The draft gives 5 November as the payment date, but the customer paid on 3 November. The 5th is when the payout was settled.",
  pay_NG1015: "This check missed a mistake. The draft gives 6 November as the payment date, but the customer paid on 4 November. The 6th is when the payout was settled.",
};

function Reasons({ ruling, passed }: { ruling: Ruling; passed: string }) {
  return ruling.reasons.length ? (
    <ul>
      {ruling.reasons.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  ) : (
    <p>{passed}</p>
  );
}

function stepsFor({ gap, evidence, investigation, ruling }: Item, mode: Mode, signOff?: SignOff): Step[] {
  const claude = mode === "claude";
  const investigated = needsInvestigation(gap) && investigation !== undefined;
  const code: Step = {
    name: "Match the files",
    kind: "Code",
    doing: "Comparing orders, payouts and bank credits",
    outcome: `${rupees(gap.impact)} gap`,
    answer: (
      <>
        <p>
          <strong>{gap.headline}.</strong> The gap is {rupees(gap.impact)} on {gap.ref}.
        </p>
        <dl>
          {gap.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      </>
    ),
  };
  const you = (outcome: string, text: string): Step => ({ name: "Sign off", kind: "Person", doing: "Waiting for your decision", outcome, answer: <p>{text}</p> });

  if (!investigated) {
    const skip = (name: string, kind: Kind): Step => ({ name, kind, doing: "", outcome: "Not needed", skipped: true, answer: <p>This step was not needed for this gap.</p> });
    const closed = ruling.decision === "auto_close";
    return [
      code,
      skip("Investigate", claude ? "Claude" : "Stand-in"),
      {
        name: "Apply the rules",
        kind: "Code",
        doing: "Checking the amount",
        outcome: DECISION[ruling.decision].label,
        answer: closed ? <p>The gap is ₹1 or less, so code closes it as rounding. No AI is used.</p> : <Reasons ruling={ruling} passed="" />,
      },
      skip("Write the message", claude ? "Claude" : "Stand-in"),
      skip("Check the message", "Claude"),
      skip("Apply the rules again", "Code"),
      closed ? skip("Sign off", "Person") : you("Over to you", "There is no AI answer for this gap, so a person has to investigate it."),
    ];
  }

  const { finding, draft, check } = investigation;
  const early = rulingBeforeDraft(gap, finding, evidence);
  const cited = evidence.find((e) => e.id === finding.evidence_id);
  const who = mode === "keyword" ? "Keyword search" : "The reckless AI";
  return [
    code,
    {
      name: "Investigate",
      kind: claude ? "Claude" : "Stand-in",
      doing: `Reading ${evidence.length} ${evidence.length === 1 ? "document" : "documents"}`,
      outcome: CAUSE[finding.cause],
      answer: (
        <>
          <p>
            <strong>{CAUSE[finding.cause]}</strong> ({finding.confidence} confidence)
          </p>
          <p>{finding.explanation}</p>
          {cited && (
            <figure>
              <figcaption>
                Quoted from {SOURCE[cited.source].toLowerCase()}: {cited.title}
              </figcaption>
              <blockquote>{finding.quote}</blockquote>
            </figure>
          )}
          <details open={!cited}>
            <summary>Documents it read ({evidence.length})</summary>
            {evidence.map((e) => (
              <figure key={e.id}>
                <figcaption>
                  {SOURCE[e.source]}: {e.title}
                </figcaption>
                <blockquote>{e.text}</blockquote>
              </figure>
            ))}
          </details>
          {!claude && <p className="aside">{who} stands in for Claude here. No AI model was used.</p>}
        </>
      ),
      instructions: claude ? INVESTIGATOR : undefined,
      received: claude ? caseFile(gap, evidence) : undefined,
    },
    {
      name: "Apply the rules",
      kind: "Code",
      doing: "Testing the answer against fixed rules",
      outcome: DECISION[early.decision].label,
      answer: (
        <>
          <p>
            <strong>{DECISION[early.decision].label}.</strong> {DECISION[early.decision].step}
          </p>
          <Reasons ruling={early} passed="The quote is real, the document can prove this cause, and the amount is within the limit." />
          <p className="aside">The next step comes from these rules, not from the AI.</p>
        </>
      ),
    },
    {
      name: "Write the message",
      kind: claude ? "Claude" : "Stand-in",
      doing: "Drafting for the right reader",
      outcome: claude ? "Draft ready" : "Template filled in",
      answer: (
        <>
          <p>
            <strong>{draft.subject}</strong>
          </p>
          <p className="pre">{draft.body}</p>
          {!claude && <p className="aside">This is a fixed template. No AI model was used.</p>}
        </>
      ),
      instructions: claude ? DRAFTER : undefined,
      received: claude ? writerInput(gap, evidence, finding, early.decision) : undefined,
    },
    claude
      ? {
          name: "Check the message",
          kind: "Claude",
          doing: "Comparing the draft with the facts",
          outcome: check.passes ? "Passed" : "Failed",
          answer: (
            <>
              <p>
                <strong>{check.passes ? "Passed. No problems reported." : "Failed."}</strong>
              </p>
              {check.problems.length > 0 && (
                <ul>
                  {check.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              {KNOWN_MISSES[gap.ref] && <p className="known-miss">{KNOWN_MISSES[gap.ref]}</p>}
            </>
          ),
          instructions: CHECKER,
          received: checkerInput(gap, evidence, finding, early.decision, draft),
        }
      : { name: "Check the message", kind: "Claude", doing: "", outcome: "Not needed", skipped: true, answer: <p>A fixed template does not need an AI check.</p> },
    {
      name: "Apply the rules again",
      kind: "Code",
      doing: "Checking every rupee figure in the draft",
      outcome: DECISION[ruling.decision].label,
      answer: (
        <>
          <p>
            <strong>{DECISION[ruling.decision].label}.</strong> {ruling.decision === early.decision ? "The draft did not change the decision." : "The draft broke a rule, so this now goes to a person."}
          </p>
          <Reasons ruling={ruling} passed="Every rupee figure in the draft matches the files." />
        </>
      ),
    },
    you(
      signOff ? (signOff.choice === "approved" ? "Approved" : "Rejected") : "Over to you",
      signOff ? `You ${signOff.choice} this. You can undo it below.` : ruling.decision === "person" ? "The rules stopped here. Nothing happens until you investigate and decide." : "Nothing is sent or changed until you approve it.",
    ),
  ];
}

export default function Workflow({
  ref,
  items,
  item,
  mode,
  signOff,
  watchRequests,
  onSelect,
  onReview,
}: {
  ref: React.RefObject<HTMLElement | null>;
  items: Item[];
  item: Item;
  mode: Mode;
  signOff?: SignOff;
  watchRequests: number;
  onSelect: (ref: string) => void;
  onReview: () => void;
}) {
  const steps = stepsFor(item, mode, signOff);
  const [at, setAt] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [answered, setAnswered] = useState(true);

  const play = () => {
    setAt(0);
    setAnswered(false);
    setPlaying(true);
  };
  const seen = useRef(watchRequests);
  useEffect(() => {
    if (watchRequests !== seen.current) play();
    seen.current = watchRequests;
  }, [watchRequests]);

  const last = steps.length - 1;
  const skipped = steps[at].skipped;
  const isAi = steps[at].kind === "Claude";
  useEffect(() => {
    if (!playing) return;
    if (skipped) {
      const t = setTimeout(() => (at === last ? setPlaying(false) : setAt(at + 1)), 250);
      return () => clearTimeout(t);
    }
    // The person's step is where the replay hands over, so it does not "work".
    const thinking = at === last ? 0 : isAi ? 1300 : 700;
    const reading = isAi ? 3200 : 1900;
    const show = setTimeout(() => setAnswered(true), thinking);
    const next = setTimeout(
      () => {
        if (at === last) return setPlaying(false);
        setAnswered(false);
        setAt(at + 1);
      },
      thinking + (at === last ? 0 : reading),
    );
    return () => {
      clearTimeout(show);
      clearTimeout(next);
    };
  }, [playing, at, last, skipped, isAi]);

  const step = steps[at];
  const status = (i: number) => (steps[i].skipped ? "skipped" : !playing || i < at || (i === at && answered) ? "done" : i === at ? "working" : "waiting");
  const showAnswer = !playing || answered || step.skipped;
  return (
    <section className="flow" ref={ref} aria-label="Watch the agents work">
      <div className="flow-top">
        <div>
          <h2>Watch the agents work</h2>
          <p>{mode === "claude" ? "Three Claude agents each do one job. Fixed rules check them, and a person has the last word." : "The same steps, with a stand-in for Claude. The rules do not change."}</p>
        </div>
        <label>
          <span>Gap</span>
          <select value={item.gap.ref} onChange={(e) => onSelect(e.target.value)}>
            {items.map(({ gap }) => (
              <option key={gap.ref} value={gap.ref}>
                {gap.headline}, {rupees(gap.impact)}
              </option>
            ))}
          </select>
        </label>
        {playing ? (
          <button onClick={() => setPlaying(false)}>Stop</button>
        ) : (
          <button className="primary" onClick={play}>
            Play the steps
          </button>
        )}
      </div>

      <div className="flow-body">
        <ol className="steps" role="list">
          {steps.map((s, i) => (
            <li key={s.name} style={{ "--order": i * 2 } as React.CSSProperties} className={`${status(i)} ${s.kind === "Claude" ? "ai" : ""}`}>
              <button
                aria-pressed={i === at}
                onClick={() => {
                  setPlaying(false);
                  setAnswered(true);
                  setAt(i);
                }}
              >
                <span className="kind">{s.kind}</span>
                <span className="step-name">{s.name}</span>
                <span className="outcome">{status(i) === "working" ? "Working" : status(i) === "waiting" ? "Waiting" : s.outcome}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="step-panel" style={{ "--order": at * 2 + 1 } as React.CSSProperties}>
          <h3>
            Step {at + 1}: {step.name}
          </h3>
          {showAnswer ? <div className="answer">{step.answer}</div> : <p className="doing">{step.doing}</p>}
          {showAnswer && at === last && !step.skipped && (
            <button className="primary" onClick={onReview}>
              Review this gap
            </button>
          )}
          {step.instructions && (
            <details>
              <summary>Instructions given to this agent</summary>
              <pre tabIndex={0}>{step.instructions}</pre>
            </details>
          )}
          {step.received && (
            <details>
              <summary>Exactly what it received</summary>
              <pre tabIndex={0}>{step.received}</pre>
            </details>
          )}
        </div>
      </div>
      <p className="sr-only" role="status">
        {playing ? `Step ${at + 1} of ${steps.length}, ${step.name}: ${showAnswer ? step.outcome : "working"}` : ""}
      </p>
      {mode === "claude" && <p className="flow-note">Claude&apos;s answers come from a saved run. The replay is paced for reading, not Claude&apos;s real speed.</p>}
    </section>
  );
}
