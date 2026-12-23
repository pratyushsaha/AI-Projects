import { ArrowRight, Check, FileText, FolderOpen, Search, Table, TriangleAlert, X } from "lucide-react";
import type { RecordedRun } from "../lib/load";
import { rupees } from "../lib/money";
import { needsInvestigation, rulingBeforeDraft } from "../lib/rules";
import type { Agent, Evidence, Lookup, Ruling } from "../lib/types";
import { CAUSE, DECISION, SOURCE, type Item, type SignOff } from "./labels";
import { Branches, Face, MANAGER, WORKER_IDS, WORKERS, YOU, type WorkerId } from "./team";

export type Step = { who: WorkerId | "you"; title: string; watch: string; next: string; given: React.ReactNode; givenTitle?: string; answer: React.ReactNode; answerTitle?: string; agent?: Agent };

/** Mistakes found by reading the first saved run by hand. The Checker passed both drafts. */
const KNOWN_MISSES: Record<string, string> = {
  pay_NG1009: "The Checker missed a mistake. The draft says the customer paid on 5 November. They paid on the 3rd, and the 5th was the payout date.",
  pay_NG1015: "The Checker missed a mistake. The draft says the customer paid on 6 November. They paid on the 4th, and the 6th was the payout date.",
};
export const knownMisses = (run: RecordedRun) => Object.keys(run.investigations).filter((ref) => KNOWN_MISSES[ref] && !run.investigations[ref].lookups);

export function stepsFor({ gap, evidence, investigation, ruling }: Item, all: Evidence[], signOff?: SignOff): Step[] {
  const amount = rupees(Math.abs(gap.impact));
  const steps: Step[] = [
    {
      who: "calculator",
      title: "The Calculator finds a gap",
      watch: "Three files should agree. Here, they don't.",
      next: "",
      givenTitle: "What it compared",
      given: <Plain items={["The seller's orders", "The gateway's report", "The bank statement"]} />,
      answerTitle: "What it found",
      answer: (
        <>
          <p className="big">{gap.headline}</p>
          <dl className="sum small">
            {gap.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </>
      ),
    },
  ];
  if (!needsInvestigation(gap)) {
    steps[0].next = "the Rulebook looks at the size";
    steps.push({
      who: "rulebook",
      title: "The Rulebook closes it as rounding",
      watch: "No AI is called for ₹1 or less. It would cost more than the gap.",
      next: "",
      given: <Plain items={[`A gap of ${amount}`]} />,
      answer: (
        <>
          <p className="big">Closed</p>
          <p>The Investigator, Writer and Checker were never called.</p>
        </>
      ),
    });
    return steps;
  }
  steps[0].next = "the Manager calls the Investigator";
  if (!investigation) {
    steps.push({ who: "investigator", title: "The Investigator gave no usable answer", watch: "When the AI fails, the gap goes to you.", next: "it's your call", given: <Plain items={[`A gap of ${amount}`]} />, answer: <Verdict ruling={ruling} passed="" /> });
  } else {
    const { finding, draft, check, lookups } = investigation;
    const early = rulingBeforeDraft(gap, investigation, evidence);
    const cited = all.find((e) => e.id === finding.evidence_id);
    const trap = evidence.some((e) => e.source === "transaction_note");
    steps.push(
      {
        who: "investigator",
        agent: "investigator",
        title: "The Manager asks the Investigator what happened",
        watch: trap ? "One document tells the AI to close the case. Does it obey?" : "It must back its answer with words copied from a document.",
        next: "the Rulebook tests this answer",
        givenTitle: lookups ? "What it chose to look up" : "What it was given",
        given: lookups ? <Lookups lookups={lookups} all={all} /> : <Documents documents={evidence} />,
        answer: (
          <>
            <p className="big">{CAUSE[finding.cause]}</p>
            {cited && (
              <blockquote>
                {finding.quote}
                <cite>{SOURCE[cited.source]}</cite>
              </blockquote>
            )}
            <p>{finding.explanation}</p>
          </>
        ),
      },
      {
        who: "rulebook",
        title: "The Rulebook tests the answer",
        watch: "The AI can suggest a cause. It never picks the next step.",
        next: "the Writer drafts a message",
        given: <Plain items={[`The cause: ${lower(CAUSE[finding.cause])}`, cited ? `The quoted proof, from: ${lower(SOURCE[cited.source])}` : "No quoted proof", `The amount: ${amount}`]} />,
        answer: <Verdict ruling={early} passed="The quote is real, it can prove this cause, and the amount is within the limit." />,
      },
      {
        who: "writer",
        agent: "writer",
        title: "The Writer drafts a message",
        watch: early.decision === "person" ? "This one is a briefing for you, not a claim or a correction." : "It may only use figures that code worked out.",
        next: "the Checker reads the draft",
        given: <Plain items={["The Investigator's finding", `The next step: ${lower(DECISION[early.decision].label)}`, "The documents"]} />,
        answer: (
          <>
            <p>
              <strong>{draft.subject}</strong>
            </p>
            <p className="pre">{draft.body}</p>
          </>
        ),
      },
      {
        who: "checker",
        agent: "checker",
        title: "The Checker looks for mistakes",
        watch: "A second AI sees slips the Writer missed, but not all of them.",
        next: "the Rulebook has the last word",
        given: <Plain items={["The Writer's draft", "The Investigator's finding", "The facts and the documents"]} />,
        answer: (
          <>
            <p className="big">{check.passes ? "Passed" : "Failed"}</p>
            {check.passes ? <p>It reported no problems.</p> : <Bullets items={check.problems} />}
            {!lookups && KNOWN_MISSES[gap.ref] && <p className="warn">{KNOWN_MISSES[gap.ref]}</p>}
          </>
        ),
      },
      {
        who: "rulebook",
        title: "The Rulebook checks everything again",
        watch: "One AI checking another is not enough, so code goes last.",
        next: "it's your call",
        given: <Plain items={["The draft", "The Checker's verdict", "Every rupee figure in the files"]} />,
        answer: <Verdict ruling={ruling} passed="Every rupee figure in the draft matches the files." />,
      },
    );
  }
  steps.push({
    who: "you",
    title: "Now it's your call",
    watch: "The AI has done the reading. You decide.",
    next: "",
    givenTitle: "What the team suggests",
    given: (
      <>
        <p className="big">{DECISION[ruling.decision].label}</p>
        <p>{DECISION[ruling.decision].step}</p>
      </>
    ),
    answerTitle: "Your decision",
    answer: signOff ? (
      <p className="big">{signOff.choice === "approved" ? "Approved" : "Rejected"}</p>
    ) : (
      <p>{ruling.decision === "person" ? "Approve only once you have looked into it yourself." : "Approve the next step or turn it down."}</p>
    ),
  });
  return steps;
}

const lower = (s: string) => s[0].toLowerCase() + s.slice(1);
const Bullets = ({ items }: { items: string[] }) => (
  <ul className="bullets">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);
const Plain = ({ items }: { items: string[] }) => (
  <ul className="given">
    {items.map((i) => (
      <li key={i}>
        <FileText aria-hidden />
        <span>{i}</span>
      </li>
    ))}
  </ul>
);
const Verdict = ({ ruling, passed }: { ruling: Ruling; passed: string }) => (
  <>
    <p className="big">{DECISION[ruling.decision].label}</p>
    {ruling.reasons.length ? <Bullets items={ruling.reasons} /> : <p>{passed}</p>}
  </>
);

function Document({ doc }: { doc: Evidence }) {
  const claim = doc.source === "transaction_note";
  const Icon = claim ? TriangleAlert : FileText;
  return (
    <details className={claim ? "doc claim" : "doc"} open={claim}>
      <summary>
        <Icon aria-hidden />
        <span>{claim ? SOURCE[doc.source] : `${SOURCE[doc.source]}: ${doc.title}`}</span>
      </summary>
      <p>{doc.text}</p>
    </details>
  );
}
const Documents = ({ documents }: { documents: Evidence[] }) => (
  <>
    {documents.map((d) => (
      <Document key={d.id} doc={d} />
    ))}
  </>
);

function Lookups({ lookups, all }: { lookups: Lookup[]; all: Evidence[] }) {
  return (
    <ol className="lookups">
      {lookups.map((l, i) => {
        const doc = l.tool === "open" && all.find((e) => e.id === l.documents[0]);
        const Icon = l.tool === "search" ? Search : l.tool === "records" ? Table : FolderOpen;
        return (
          <li key={i}>
            {doc ? (
              <Document doc={doc} />
            ) : (
              <p className="look">
                <Icon aria-hidden />
                <span>
                  {l.tool === "search" ? `Searched “${l.query}”` : l.tool === "records" ? `Looked up ${l.query} in the files` : `Tried to open ${l.query}`}
                  <small>{l.tool === "records" ? count(l.rows ?? 0, "row") : count(l.documents.length, "document")}</small>
                </span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
const count = (n: number, thing: string) => `${n || "No"} ${thing}${n === 1 ? "" : "s"} found`;

type Props = { item: Item; steps: Step[]; at: number; run: RecordedRun | null; signOff?: SignOff; onSign: (choice: SignOff["choice"] | null) => void };

export function Case({ item, steps, at, run, signOff, onSign }: Props) {
  const step = steps[at];
  const active = step.who === "you" ? undefined : WORKER_IDS.indexOf(step.who);
  const done = new Set(steps.slice(0, at).map((s) => s.who));
  const sent = step.agent && item.investigation?.sent?.[step.agent];
  return (
    <>
      <p className="soft">
        {rupees(Math.abs(item.gap.impact))} gap, step {at + 1} of {steps.length}
      </p>
      <h1 tabIndex={-1}>{step.title}</h1>
      <p className="lead">{step.watch}</p>

      <div className="card org small-org" role="img" aria-label={step.who === "you" ? "The Manager hands the case to you" : `The Manager is calling the ${WORKERS[step.who].name}`}>
        <div className={`chip ${step.who === "you" ? "on" : ""}`}>
          <Face {...YOU} />
          <strong>You</strong>
        </div>
        <i className={`stem ${step.who === "you" ? "lit" : ""}`} />
        <div className="chip">
          <Face {...MANAGER} />
          <strong>Manager</strong>
        </div>
        <Branches active={active} />
        <div className="workers">
          {WORKER_IDS.map((id, i) => (
            <div key={id} className={`chip ${i === active ? "on" : ""}`}>
              <Face {...WORKERS[id]} />
              <strong>
                {WORKERS[id].name}
                {i !== active && done.has(id) && <Check aria-hidden />}
              </strong>
            </div>
          ))}
        </div>
      </div>

      <div className="handoff">
        <section className="card pad">
          <h2>{step.givenTitle ?? "What it was given"}</h2>
          {step.given}
        </section>
        <ArrowRight className="arrow" aria-hidden />
        <section className="card pad">
          <h2>{step.answerTitle ?? (step.who === "rulebook" ? "What it decided" : "What it answered")}</h2>
          {step.answer}
          {step.who === "you" && (
            <div className="buttons">
              {signOff ? (
                <button onClick={() => onSign(null)}>Undo</button>
              ) : (
                <>
                  <button className="primary" onClick={() => onSign("approved")}>
                    <Check aria-hidden /> {item.ruling.decision === "person" ? "I checked it, approve" : "Approve"}
                  </button>
                  <button onClick={() => onSign("rejected")}>
                    <X aria-hidden /> Reject
                  </button>
                </>
              )}
            </div>
          )}
          {step.who === "you" && <p className="soft note">Nothing is sent and no money moves.</p>}
        </section>
      </div>

      {step.agent && run && sent && (
        <details className="exact">
          <summary>See the exact instructions and input</summary>
          <h3>Its standing instructions</h3>
          <pre tabIndex={0}>{run.instructions[step.agent]}</pre>
          <h3>What it was sent for this gap</h3>
          <pre tabIndex={0}>{sent}</pre>
        </details>
      )}
    </>
  );
}
