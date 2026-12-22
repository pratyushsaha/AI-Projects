/** Describes each stage for one gap: what it does, why it is there, and what happened. */
import { BookOpen, ClipboardCheck, FileCheck, FileSpreadsheet, type LucideIcon, Landmark, Mail, PenLine, ReceiptText, Scale, Search, Send, ShieldCheck, StickyNote, Ticket, UserRound, X, Check, CircleCheck, Coins } from "lucide-react";
import { rupees } from "../lib/money";
import { caseFile, CHECKER, checkerInput, DRAFTER, INVESTIGATOR, writerInput } from "../lib/prompts";
import { needsInvestigation, rulingBeforeDraft } from "../lib/rules";
import type { Decision, EvidenceSource, Ruling } from "../lib/types";
import { CAUSE, DECISION, SOURCE, type Item, type Mode, type SignOff } from "./labels";

export type Kind = "Code" | "Claude agent" | "Stand-in" | "Person";
export type Step = {
  id: string;
  name: string;
  kind: Kind;
  icon: LucideIcon;
  does: string;
  why: string;
  /** Shown while the step is running. */
  doing: string;
  /** One short line for the tree. */
  outcome: string;
  happened: React.ReactNode;
  instructions?: string;
  received?: string;
};
/** `step` marks a stage. Other nodes are leaves: files, documents and possible outcomes. */
export type TreeNode = { id: string; icon: LucideIcon; label: string; step?: number; onPath: boolean; /** Index of the step that settles whether this leaf is used. */ settledBy: number };
export type Tree = { rows: TreeNode[][]; edges: [from: string, to: string][] };

/** Mistakes found by reading the saved Claude run by hand. The AI check passed both drafts. */
const KNOWN_MISSES: Record<string, string> = {
  pay_NG1009: "This check missed a mistake. The draft gives 5 November as the payment date, but the customer paid on 3 November. The 5th is when the payout was settled.",
  pay_NG1015: "This check missed a mistake. The draft gives 6 November as the payment date, but the customer paid on 4 November. The 6th is when the payout was settled.",
};
const SOURCE_ICON: Record<EvidenceSource, LucideIcon> = { rate_card: ReceiptText, gateway_email: Mail, support_ticket: Ticket, customer_email: Mail, transaction_note: StickyNote };
const OUTCOMES: { decision: Decision; icon: LucideIcon }[] = [
  { decision: "claim", icon: Send },
  { decision: "fix_books", icon: BookOpen },
  { decision: "close", icon: CircleCheck },
  { decision: "person", icon: UserRound },
];

function Reasons({ ruling, passed }: { ruling: Ruling; passed: string }) {
  if (!ruling.reasons.length) return <p>{passed}</p>;
  return (
    <ul>
      {ruling.reasons.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}

export function stepsFor({ gap, evidence, investigation, ruling }: Item, mode: Mode, signOff?: SignOff): Step[] {
  const claude = mode === "claude";
  const agent: Kind = claude ? "Claude agent" : "Stand-in";
  const steps: Step[] = [
    {
      id: "match",
      name: "Match the files",
      kind: "Code",
      icon: FileCheck,
      does: "Lines up every order with the gateway's report, then every payout with the bank statement. Anything that doesn't add up becomes a gap.",
      why: "This is exact arithmetic, so code does it. AI can get sums wrong.",
      doing: "Comparing orders, payouts and bank credits",
      outcome: `${rupees(gap.impact)} gap`,
      happened: (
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
    },
  ];
  if (!needsInvestigation(gap)) {
    steps.push({
      id: "rounding",
      name: "Close as rounding",
      kind: "Code",
      icon: Coins,
      does: "Closes any gap of ₹1 or less.",
      why: "Tiny differences come from rounding. Paying for AI or taking up someone's time would cost more than the gap.",
      doing: "Checking the size of the gap",
      outcome: "Closed",
      happened: <p>This gap is {rupees(Math.abs(gap.impact))}, so it was closed here. No AI was used, and the other stages were not needed.</p>,
    });
    return steps;
  }

  const finding = investigation?.finding;
  const early = finding ? rulingBeforeDraft(gap, finding, evidence) : ruling;
  const cited = evidence.find((e) => e.id === finding?.evidence_id);
  const who = mode === "keyword" ? "a simple keyword search" : "a simulated reckless AI";
  steps.push(
    {
      id: "investigate",
      name: claude ? "Investigator agent" : "Investigator stand-in",
      kind: agent,
      icon: Search,
      does: "Reads the emails, tickets and notes linked to this gap. It picks the most likely cause and copies the exact words that support it.",
      why: "People describe the same problem in many ways, sometimes in Hinglish. Understanding messy text is what AI is good at.",
      doing: `Reading ${evidence.length} ${evidence.length === 1 ? "document" : "documents"}`,
      outcome: finding ? CAUSE[finding.cause] : "No usable answer",
      happened: finding ? (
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
          {!claude && <p className="aside">This was {who}, not an AI model.</p>}
        </>
      ) : (
        <p>The agent did not return a usable answer.</p>
      ),
      instructions: claude ? INVESTIGATOR : undefined,
      received: claude ? caseFile(gap, evidence) : undefined,
    },
    {
      id: "rules",
      name: "Rules, first check",
      kind: "Code",
      icon: Scale,
      does: "Tests the investigator's answer. Is the quote real? Can that document prove this cause? Is the amount within the limit? It then picks one of four next steps.",
      why: "The AI can suggest a cause, but it never chooses what happens to the money.",
      doing: "Testing the answer against fixed rules",
      outcome: DECISION[early.decision].label,
      happened: (
        <>
          <p>
            <strong>{DECISION[early.decision].label}.</strong> {DECISION[early.decision].step}
          </p>
          <Reasons ruling={early} passed="The quote is real, the document can prove this cause, and the amount is within the limit." />
        </>
      ),
    },
  );
  if (investigation) {
    const { draft, check } = investigation;
    steps.push({
      id: "write",
      name: claude ? "Writer agent" : "Message template",
      kind: agent,
      icon: PenLine,
      does: "Drafts a message for whoever acts next: the gateway, the accounts team or the finance manager.",
      why: "It saves someone from writing the message from scratch. It is told to use only the figures that code worked out.",
      doing: "Writing for the right reader",
      outcome: claude ? "Draft ready" : "Template filled in",
      happened: (
        <>
          <p>
            <strong>{draft.subject}</strong>
          </p>
          <p className="pre">{draft.body}</p>
          {!claude && <p className="aside">This is a fixed template, not an AI model.</p>}
        </>
      ),
      instructions: claude ? DRAFTER : undefined,
      received: claude ? writerInput(gap, evidence, investigation.finding, early.decision) : undefined,
    });
    if (claude)
      steps.push({
        id: "check",
        name: "Checker agent",
        kind: agent,
        icon: ClipboardCheck,
        does: "Compares the draft with the facts and documents. It looks for wrong figures, wrong references and claims without support.",
        why: "A separate check catches some mistakes that the writer cannot see in its own work, though not all of them.",
        doing: "Comparing the draft with the facts",
        outcome: check.passes ? "Passed" : "Failed",
        happened: (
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
        received: checkerInput(gap, evidence, investigation.finding, early.decision, draft),
      });
    steps.push({
      id: "recheck",
      name: "Rules, final check",
      kind: "Code",
      icon: ShieldCheck,
      does: "Runs the rules again, now with the draft. It also compares every rupee figure in the message with the files.",
      why: "One AI checking another is not enough, so code has the final check.",
      doing: "Checking every rupee figure in the draft",
      outcome: DECISION[ruling.decision].label,
      happened: (
        <>
          <p>
            <strong>{DECISION[ruling.decision].label}.</strong> {ruling.decision === early.decision ? "The draft did not change the decision." : "The draft broke a rule, so this now goes to a person."}
          </p>
          <Reasons ruling={ruling} passed="Every rupee figure in the draft matches the files." />
        </>
      ),
    });
  }
  steps.push({
    id: "decide",
    name: "Your decision",
    kind: "Person",
    icon: UserRound,
    does: "You play the finance executive. You can approve the next step or reject it.",
    why: "Money and customer relationships are at stake, so a person is always responsible for the outcome.",
    doing: "Waiting for you",
    outcome: signOff ? (signOff.choice === "approved" ? "Approved" : "Rejected") : "Over to you",
    happened: (
      <p>
        {signOff ? `You ${signOff.choice} this.` : ruling.decision === "person" ? "The rules want you to look into this one before you approve anything." : `Suggested next step: ${DECISION[ruling.decision].step}`} Nothing is sent from this
        page.
      </p>
    ),
  });
  return steps;
}

export function treeFor(steps: Step[], { evidence, investigation, ruling, gap }: Item, signOff?: SignOff): Tree {
  const at = (id: string) => steps.findIndex((s) => s.id === id);
  const stage = (id: string): TreeNode => ({ id, icon: steps[at(id)].icon, label: steps[at(id)].name, step: at(id), onPath: true, settledBy: at(id) });
  const leaf = (id: string, icon: LucideIcon, label: string, onPath: boolean, settledBy: number): TreeNode => ({ id, icon, label, onPath, settledBy });

  const files = [leaf("orders", FileSpreadsheet, "Orders", true, 0), leaf("report", ReceiptText, "Gateway report", true, 0), leaf("bank", Landmark, "Bank statement", true, 0)];
  const rows: TreeNode[][] = [files, [stage("match")]];
  const edges: Tree["edges"] = files.map((f) => [f.id, "match"]);

  if (at("rounding") >= 0) {
    rows.push([stage("rounding"), leaf("investigate", Search, "Investigator agent, for bigger gaps", false, 1)]);
    edges.push(["match", "rounding"], ["match", "investigate"]);
    return { rows, edges };
  }
  rows.push([leaf("rounding", Coins, "Close as rounding, if ₹1 or less", false, 0), stage("investigate")]);
  edges.push(["match", "rounding"], ["match", "investigate"]);

  const cited = evidence.some((e) => e.id === investigation?.finding.evidence_id);
  rows.push(evidence.map((e) => leaf(e.id, SOURCE_ICON[e.source], SOURCE[e.source], !cited || e.id === investigation?.finding.evidence_id, at("investigate"))));
  evidence.forEach((e) => edges.push(["investigate", e.id], [e.id, "rules"]));
  rows.push([stage("rules")]);

  const early = investigation ? rulingBeforeDraft(gap, investigation.finding, evidence) : ruling;
  rows.push(OUTCOMES.map((o) => leaf(o.decision, o.icon, DECISION[o.decision].label, o.decision === early.decision, at("rules"))));
  OUTCOMES.forEach((o) => edges.push(["rules", o.decision]));

  let previous: string = early.decision;
  for (const s of steps.slice(at("rules") + 1)) {
    rows.push([stage(s.id)]);
    edges.push([previous, s.id]);
    previous = s.id;
  }
  rows.push([leaf("approve", Check, "Approve", signOff?.choice !== "rejected", signOff ? at("decide") : Infinity), leaf("reject", X, "Reject", signOff?.choice !== "approved", signOff ? at("decide") : Infinity)]);
  edges.push(["decide", "approve"], ["decide", "reject"]);
  return { rows, edges };
}
