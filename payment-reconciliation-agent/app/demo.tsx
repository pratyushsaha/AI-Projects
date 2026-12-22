"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AnswerKey, RecordedRun } from "../lib/load";
import { rupees } from "../lib/money";
import { evidenceFor, reconcile, type Reconciliation } from "../lib/reconcile";
import { applyRules } from "../lib/rules";
import { score, type Investigator } from "../lib/score";
import { keywordInvestigator, recklessInvestigator } from "../lib/standins";
import type { BankRow, Decision, Evidence, EvidenceSource, Gap, Investigation, Order, Ruling, SettlementRow } from "../lib/types";

type Data = { orders: Order[]; settlements: SettlementRow[]; bank: BankRow[]; evidence: Evidence[] };
type Mode = "claude" | "keyword" | "reckless";
type SignOff = { choice: "approved" | "rejected"; at: string };
type Item = { gap: Gap; evidence: Evidence[]; investigation?: Investigation; ruling: Ruling };

const DECISION: Record<Decision, { label: string; step: string }> = {
  person: { label: "Needs a person", step: "Look into this before anything else happens." },
  claim: { label: "Claim from gateway", step: "Ask SamplePay to correct it." },
  fix_books: { label: "Fix the books", step: "Record it in the seller's own accounts." },
  close: { label: "Close, explained", step: "No action. Keep the note on file." },
  auto_close: { label: "Closed as rounding", step: "Closed by code, because it is ₹1 or less." },
};
const CAUSE: Record<Ruling["cause"], string> = {
  payout_failed: "The payout failed on its way to the bank",
  fee_overcharge: "The gateway charged more than the agreed rate",
  agreed_rate: "The higher rate was agreed for this payment",
  duplicate_refund: "The same refund was sent twice",
  unrecorded_refund: "The team made a refund and did not record it",
  payment_reversed: "The customer's payment was reversed",
  chargeback: "The customer opened a dispute",
  unknown: "No cause found",
  rounding: "Rounding",
};
const SOURCE: Record<EvidenceSource, string> = {
  rate_card: "Rate card",
  gateway_email: "Email from the gateway",
  support_ticket: "Support ticket",
  customer_email: "Email from a customer",
  transaction_note: "Note typed on the transaction",
};
const STORE = "reconciliation-signoffs-v1";
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default function Demo({ data, answerKey, claude }: { data: Data; answerKey: AnswerKey; claude: RecordedRun | null }) {
  const [mode, setMode] = useState<Mode>(claude ? "claude" : "keyword");
  const [withBank, setWithBank] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [signOffs, setSignOffs] = useState<Record<string, SignOff>>({});
  const detail = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      setSignOffs(JSON.parse(localStorage.getItem(STORE) ?? "{}"));
    } catch {}
  }, []);
  const save = (next: Record<string, SignOff>) => {
    setSignOffs(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {}
  };

  const investigator: Investigator = useMemo(
    () => (mode === "claude" ? (g) => claude?.investigations[g.ref] : mode === "keyword" ? keywordInvestigator : recklessInvestigator),
    [mode, claude],
  );
  const result = useMemo(() => reconcile({ ...data, bank: withBank ? data.bank : undefined }), [data, withBank]);
  const items: Item[] = useMemo(() => {
    if (result.status !== "complete") return [];
    return result.gaps.map((gap) => {
      const evidence = evidenceFor(gap, data.evidence);
      const investigation = investigator(gap, evidence);
      return { gap, evidence, investigation, ruling: applyRules(gap, investigation, evidence) };
    });
  }, [result, data.evidence, investigator]);
  const marks = useMemo(() => (result.status === "complete" ? score(result.gaps, data.evidence, answerKey, investigator) : null), [result, data.evidence, answerKey, investigator]);

  const current = items.find((i) => i.gap.ref === selected) ?? items[0];
  const choose = (ref: string) => {
    setSelected(ref);
    if (window.matchMedia("(max-width: 860px)").matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <main>
      <header className="top">
        <div>
          <h1>Where did the money go?</h1>
          <p>
            Neelgarh Home sold online from 2 to 13 November 2026 and was paid through SamplePay. This page compares its orders, the gateway&apos;s report and the bank statement, then explains each gap.
          </p>
        </div>
        <p className="fiction">Both companies and all figures are made up.</p>
      </header>

      <section className="controls" aria-label="Demo settings">
        <fieldset>
          <legend>Who investigates the gaps?</legend>
          {claude && <Choice name="Claude" checked={mode === "claude"} onChange={() => setMode("claude")} />}
          <Choice name="Keyword search" checked={mode === "keyword"} onChange={() => setMode("keyword")} />
          <Choice name="Reckless AI" checked={mode === "reckless"} onChange={() => setMode("reckless")} />
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={!withBank} onChange={(e) => setWithBank(!e.target.checked)} />
          Remove the bank statement
        </label>
        <p className="mode-note">
          {mode === "claude" && claude && `Replaying a saved run by ${claude.model} from ${new Date(claude.recordedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}.`}
          {mode === "keyword" && (claude ? "Simple word matching, with no AI. This is the baseline Claude has to beat." : "Simple word matching, with no AI. The Claude run has not been recorded yet.")}
          {mode === "reckless" && "A simulated AI that tries every answer to get each gap waved through. The rules still apply."}
        </p>
      </section>

      {result.status === "incomplete" ? (
        <section className="stopped" role="status">
          <h2>Stopped: {result.missing.join(" and ")} is missing</h2>
          <p>Without it, nobody can tell which payouts arrived. Add the file for 1 to 14 November 2026 and run the check again. No gaps were guessed.</p>
          <button onClick={() => setWithBank(true)}>Put the bank statement back</button>
        </section>
      ) : (
        <>
          <Statement r={result} />
          <section className="work">
            <div className="list">
              <h2>{items.length} gaps to explain</h2>
              <ul>
                {items.map((item) => (
                  <li key={item.gap.ref}>
                    <button className="row" aria-pressed={current?.gap.ref === item.gap.ref} onClick={() => choose(item.gap.ref)}>
                      <span className="row-title">{item.gap.headline}</span>
                      <span className="row-amount">{rupees(item.gap.impact)}</span>
                      <span className="row-ref">{item.gap.ref}</span>
                      <Tag decision={item.ruling.decision} signOff={signOffs[`${mode}:${item.gap.ref}`]} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {current && (
              <Detail
                ref={detail}
                item={current}
                mode={mode}
                signOff={signOffs[`${mode}:${current.gap.ref}`]}
                onSign={(choice) => {
                  const key = `${mode}:${current.gap.ref}`;
                  const next = { ...signOffs };
                  if (choice) next[key] = { choice, at: new Date().toISOString() };
                  else delete next[key];
                  save(next);
                }}
              />
            )}
          </section>
          {marks && <Marks marks={marks} mode={mode} />}
        </>
      )}
    </main>
  );
}

function Choice({ name, checked, onChange }: { name: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="choice">
      <input type="radio" name="investigator" checked={checked} onChange={onChange} />
      <span>{name}</span>
    </label>
  );
}

function Statement({ r }: { r: Reconciliation }) {
  const lines: [string, number][] = [
    [`${r.totalOrders} paid orders`, r.ordersPaid],
    ["Gateway fees and GST at the usual 2%", -r.expectedFees],
    ["Refunds in the books", -r.bookedRefunds],
    ["Payouts not due yet", -r.inTransit],
  ];
  return (
    <section className="statement" aria-label="Reconciliation statement">
      <table>
        <tbody>
          {lines.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{rupees(value)}</td>
            </tr>
          ))}
          <tr className="total">
            <th scope="row">Expected in the bank</th>
            <td>{rupees(r.expected)}</td>
          </tr>
          <tr>
            <th scope="row">Received from the gateway</th>
            <td>{rupees(r.received)}</td>
          </tr>
        </tbody>
      </table>
      <div className="missing">
        <p>Short by</p>
        <strong>{rupees(r.difference)}</strong>
        <p>
          {r.matchedOrders} of {r.totalOrders} orders have no gap of their own. The {r.gaps.length} gaps below add up to this amount, to the paisa.
        </p>
      </div>
    </section>
  );
}

function Tag({ decision, signOff }: { decision: Decision; signOff?: SignOff }) {
  return <span className={`tag ${signOff ? signOff.choice : decision}`}>{signOff ? (signOff.choice === "approved" ? "Approved by you" : "Rejected by you") : DECISION[decision].label}</span>;
}

function Detail({ ref, item, mode, signOff, onSign }: { ref: React.Ref<HTMLElement>; item: Item; mode: Mode; signOff?: SignOff; onSign: (c: SignOff["choice"] | null) => void }) {
  const { gap, evidence, investigation, ruling } = item;
  const auto = ruling.decision === "auto_close";
  const finding = auto ? undefined : investigation?.finding;
  const others = evidence.filter((e) => e.id !== finding?.evidence_id);
  const cited = evidence.find((e) => e.id === finding?.evidence_id);
  const who = mode === "claude" ? "Claude" : mode === "keyword" ? "Keyword search" : "The reckless AI";
  return (
    <article className="detail" ref={ref} aria-live="polite">
      <header>
        <h2>{gap.headline}</h2>
        <p className="amount">{rupees(gap.impact)}</p>
        <p className="meta">
          {gap.ref}, {day(gap.date)}
        </p>
      </header>

      <h3>What the files show</h3>
      <dl>
        {gap.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>

      {finding && (
        <>
          <h3>{who} suggests</h3>
          <p className="cause">
            {CAUSE[finding.cause]}
            {finding.cause !== "unknown" && <span> ({finding.confidence} confidence)</span>}
          </p>
          <p>{finding.explanation}</p>
          {cited && (
            <figure>
              <figcaption>
                {SOURCE[cited.source]}: {cited.title}
              </figcaption>
              <blockquote>
                <Highlighted text={cited.text} quote={finding.quote} />
              </blockquote>
            </figure>
          )}
        </>
      )}
      {!auto && others.length > 0 && (
        <details>
          <summary>
            {cited ? "Other documents checked" : "Documents checked"} ({others.length})
          </summary>
          {others.map((e) => (
            <figure key={e.id}>
              <figcaption>
                {SOURCE[e.source]}: {e.title}
              </figcaption>
              <blockquote>{e.text}</blockquote>
            </figure>
          ))}
        </details>
      )}

      <div className={`ruling ${ruling.decision}`}>
        <h3>{DECISION[ruling.decision].label}</h3>
        <p>{DECISION[ruling.decision].step}</p>
        {ruling.reasons.length > 0 && (
          <ul>
            {ruling.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </div>

      {!auto && investigation && (
        <>
          <details>
            <summary>Draft message</summary>
            <div className="draft">
              <strong>{investigation.draft.subject}</strong>
              <p>{investigation.draft.body}</p>
              <small>{mode === "claude" ? "Written by Claude and checked by a second AI step." : "Filled in from a fixed template."} Nothing is sent from this page.</small>
            </div>
          </details>
          <div className="signoff">
            {signOff ? (
              <>
                <p>
                  You {signOff.choice} this on {new Date(signOff.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.
                </p>
                <button onClick={() => onSign(null)}>Undo</button>
              </>
            ) : (
              <>
                <button className="primary" onClick={() => onSign("approved")}>
                  {ruling.decision === "person" ? "I checked it, approve" : "Approve"}
                </button>
                <button onClick={() => onSign("rejected")}>Reject</button>
              </>
            )}
          </div>
        </>
      )}
    </article>
  );
}

function Highlighted({ text, quote }: { text: string; quote: string }) {
  const at = quote ? text.toLowerCase().indexOf(quote.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + quote.length)}</mark>
      {text.slice(at + quote.length)}
    </>
  );
}

function Marks({ marks, mode }: { marks: ReturnType<typeof score>; mode: Mode }) {
  const slipped = marks.rows.filter((r) => r.decision === "person" && r.gotDecision !== "person").length;
  return (
    <section className="marks">
      <h2>{mode === "reckless" ? (slipped ? `${slipped} risky gaps got past the rules` : "Nothing risky got past the rules") : `${marks.decisions} of ${marks.total} decisions match the answer key`}</h2>
      <p>
        {mode === "reckless"
          ? "The four cases that need a person still went to one. The rest are safe to act on, because the documents support them."
          : `The answers were written before any run. The cause was right in ${marks.causes} of ${marks.total}.`}
      </p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Results by case">
        <table>
          <thead>
            <tr>
              <th>Case</th>
              <th>Right answer</th>
              <th>This run</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {marks.rows.map((r) => (
              <tr key={r.case}>
                <th scope="row">
                  {r.title}
                  <small>{r.why}</small>
                </th>
                <td>{DECISION[r.decision].label}</td>
                <td>{DECISION[r.gotDecision as Decision]?.label ?? r.gotDecision}</td>
                <td className={r.decisionRight ? "ok" : "miss"}>{r.decisionRight ? (r.causeRight ? "Match" : "Right step, wrong cause") : "Miss"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
