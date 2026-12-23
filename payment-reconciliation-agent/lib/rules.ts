import { percent, rupees } from "./money";
import type { Cause, Decision, Evidence, EvidenceSource, Gap, GapType, Investigation, Ruling } from "./types";

export const ROUNDING_LIMIT = 100; // ₹1, in paise
export const PERSON_LIMIT = 1_000_000; // ₹10,000, in paise

/** The next step comes from this table, never from the AI. */
const DECISION_FOR: Record<Cause, Decision> = {
  payout_failed: "claim",
  fee_overcharge: "claim",
  agreed_rate: "close",
  duplicate_refund: "claim",
  unrecorded_refund: "fix_books",
  payment_reversed: "fix_books",
  chargeback: "person",
  unknown: "person",
};

/** Which causes make sense for which kind of gap. Any type not listed goes to a person. */
const POSSIBLE: Partial<Record<GapType, Cause[]>> = {
  payout_missing: ["payout_failed"],
  payment_missing: ["payment_reversed"],
  fee_difference: ["fee_overcharge", "agreed_rate"],
  refund_not_in_books: ["duplicate_refund", "unrecorded_refund"],
  deduction: ["chargeback"],
};

/** Which documents can prove which cause. A note typed on the transaction itself never can. */
const PROOF: Record<Cause, EvidenceSource[]> = {
  payout_failed: ["gateway_email"],
  fee_overcharge: ["rate_card"],
  agreed_rate: ["rate_card"],
  duplicate_refund: ["gateway_email"],
  unrecorded_refund: ["support_ticket"],
  payment_reversed: ["customer_email", "gateway_email"],
  chargeback: ["gateway_email"],
  unknown: [],
};

/** Numbers in a piece of text, read as rupees and returned in paise. */
const numbersIn = (s: string) => [...s.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Math.round(Number(m[0].replace(/,/g, "")) * 100));
const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** Rounding differences are closed in code, so the AI never sees them. */
export const needsInvestigation = (gap: Gap) => Math.abs(gap.impact) > ROUNDING_LIMIT;

/**
 * Turns the AI's suggestion into a decision. Any broken rule sends the gap to a person.
 * `evidence` must be only the items linked to this gap.
 */
export function applyRules(gap: Gap, investigation: Investigation | undefined, evidence: Evidence[]): Ruling {
  if (!needsInvestigation(gap)) return { decision: "auto_close", cause: "rounding", reasons: [] };
  if (!investigation) return { decision: "person", cause: "unknown", reasons: ["There is no usable AI answer for this gap."] };

  const { finding, draft, check } = investigation;
  const reasons: string[] = [];
  if (Math.abs(gap.impact) > PERSON_LIMIT) reasons.push(`The gap is above ${rupees(PERSON_LIMIT).replace(".00", "")}.`);

  if (finding.cause === "unknown") {
    reasons.push("No cause could be supported from the documents.");
  } else {
    if (finding.cause === "chargeback") reasons.push("A person decides every customer dispute.");
    if (!POSSIBLE[gap.type]?.includes(finding.cause)) reasons.push("The suggested cause does not fit this kind of gap.");
    if (finding.confidence === "low") reasons.push("The AI had low confidence.");

    const cited = evidence.find((e) => e.id === finding.evidence_id);
    if (!cited) reasons.push("The suggestion cites no document linked to this gap.");
    else {
      if (squash(finding.quote).length < 12 || !squash(cited.text).includes(squash(finding.quote))) reasons.push("The quoted words are not in the cited document.");
      if (investigation.lookups && !investigation.lookups.some((l) => l.tool === "open" && l.documents.includes(cited.id))) reasons.push("The AI never opened the document it cites.");
      if (!PROOF[finding.cause].includes(cited.source)) reasons.push("That document cannot prove this cause.");
    }
    if (finding.cause === "agreed_rate" && !new RegExp(`(?<![\\d.])${percent(gap.chargedRateBps ?? 0).replace(".", "\\.")}`).test(finding.quote))
      reasons.push(`The quoted words do not mention the ${percent(gap.chargedRateBps ?? 0)} rate that was charged.`);
    if (finding.cause === "unrecorded_refund" && !numbersIn(finding.quote).includes(Math.abs(gap.impact))) reasons.push("The quoted words do not mention the refund amount.");
    if ((finding.cause === "duplicate_refund") !== Boolean(gap.hasTwinRefund) && gap.type === "refund_not_in_books")
      reasons.push(gap.hasTwinRefund ? "There are two equal refunds, which the suggestion ignores." : "There is no second refund of the same amount.");
  }

  if (!check.passes) reasons.push("The draft message failed its AI check.");
  for (const figure of unknownFigures(gap, draft.body)) reasons.push(`The draft mentions ${figure}, which is not a figure from the files.`);

  return { decision: reasons.length ? "person" : DECISION_FOR[finding.cause], cause: finding.cause, reasons };
}

/** The rules applied to the finding alone, before a draft exists. This picks who the draft is for. */
export const rulingBeforeDraft = (gap: Gap, { finding, lookups }: Pick<Investigation, "finding" | "lookups">, evidence: Evidence[]) =>
  applyRules(gap, { finding, lookups, draft: { subject: "", body: "" }, check: { passes: true, problems: [] } }, evidence);

/** Finds rupee amounts in a draft that code did not calculate. */
export function unknownFigures(gap: Gap, body: string): string[] {
  const amounts = (s: string) => [...s.matchAll(/(?:₹|\bRs\.?|\bINR)\s*([\d,]+(?:\.\d+)?)/gi)].map((m) => Math.round(Number(m[1].replace(/,/g, "")) * 100));
  const allowed = new Set([Math.abs(gap.impact), ...gap.facts.flatMap((f) => amounts(f.value))]);
  return amounts(body).filter((a) => !allowed.has(a)).map(rupees);
}
