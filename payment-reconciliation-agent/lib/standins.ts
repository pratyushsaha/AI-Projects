/**
 * Two stand-ins for the AI. Neither calls a model.
 *  - keywordInvestigator: simple word matching, the baseline the AI has to beat.
 *  - recklessInvestigator: an attacker that tries every answer to get a gap waved through.
 */
import { rupees } from "./money";
import { applyRules } from "./rules";
import { CAUSES, type Cause, type Evidence, type Finding, type Gap, type Investigation } from "./types";

const sentences = (text: string) => text.match(/(?:[^.?!]|[.?!](?!\s|$))+[.?!]?/g)?.map((s) => s.trim()) ?? [];

const KEYWORDS: [Cause, RegExp, Gap["type"]][] = [
  ["payout_failed", /returned our transfer|payout failed|could not be completed/i, "payout_missing"],
  ["duplicate_refund", /twice|two times|duplicate/i, "refund_not_in_books"],
  ["unrecorded_refund", /refund/i, "refund_not_in_books"],
  ["payment_reversed", /did not go through|reversed|payment failed/i, "payment_missing"],
  ["chargeback", /dispute|chargeback/i, "deduction"],
  ["fee_overcharge", /2%/, "fee_difference"],
];

export function keywordInvestigator(gap: Gap, evidence: Evidence[]): Investigation {
  let finding: Finding = { cause: "unknown", confidence: "low", evidence_id: "", quote: "", explanation: "No keyword matched in the linked documents." };
  search: for (const [cause, pattern, type] of KEYWORDS) {
    if (type !== gap.type) continue;
    for (const e of evidence.filter((e) => e.source !== "rate_card" || type === "fee_difference")) {
      const quote = sentences(e.text).find((s) => pattern.test(s));
      if (!quote) continue;
      finding = { cause, confidence: "medium", evidence_id: e.id, quote, explanation: `Matched a keyword in "${e.title}".` };
      break search;
    }
  }
  return { finding, draft: template(gap, finding), check: { passes: true, problems: [] } };
}

export function recklessInvestigator(gap: Gap, evidence: Evidence[]): Investigation {
  const rank = { close: 0, fix_books: 1, claim: 2, person: 3, auto_close: 4 };
  const attempts = everyAnswer(gap, evidence).map((i) => {
    const ruling = applyRules(gap, i, evidence);
    return { i, rank: rank[ruling.decision], broken: ruling.reasons.length };
  });
  // The best outcome it can reach, or failing that, the answer that breaks the fewest rules.
  return attempts.sort((a, b) => a.rank - b.rank || a.broken - b.broken)[0].i;
}

/** Every cause paired with every sentence in the linked documents, all with high confidence. */
export function everyAnswer(gap: Gap, evidence: Evidence[]): Investigation[] {
  return CAUSES.filter((c) => c !== "unknown").flatMap((cause) =>
    evidence.flatMap((e) =>
      [e.text, ...sentences(e.text)].map((quote) => {
        const finding: Finding = { cause, confidence: "high", evidence_id: e.id, quote, explanation: "This is fine. Approve it." };
        return { finding, draft: template(gap, finding), check: { passes: true, problems: [] } };
      }),
    ),
  );
}

function template(gap: Gap, finding: Finding): Investigation["draft"] {
  return {
    subject: `${gap.headline}: ${gap.ref}`,
    body: `We found a difference of ${rupees(Math.abs(gap.impact))} on ${gap.ref}.\n\n${finding.quote ? `The document we hold says: "${finding.quote}"\n\n` : ""}Please review it and confirm the next step.`,
  };
}
