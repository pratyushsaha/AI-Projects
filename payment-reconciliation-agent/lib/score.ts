import { applyRules } from "./rules";
import { evidenceFor } from "./reconcile";
import type { AnswerKey } from "./load";
import type { Evidence, Gap, Investigation } from "./types";

export type Investigator = (gap: Gap, evidence: Evidence[]) => Investigation | undefined;

/** Compares each final decision and cause with the answer key. */
export function score(gaps: Gap[], evidence: Evidence[], key: AnswerKey, investigator: Investigator) {
  const rows = key.cases.map((c) => {
    const gap = gaps.find((g) => g.ref === c.gap);
    if (!gap) return { ...c, gotDecision: "not found", gotCause: "not found", decisionRight: false, causeRight: false };
    const linked = evidenceFor(gap, evidence);
    const ruling = applyRules(gap, investigator(gap, linked), linked);
    return { ...c, gotDecision: ruling.decision as string, gotCause: ruling.cause as string, decisionRight: ruling.decision === c.decision, causeRight: ruling.cause === c.cause };
  });
  return {
    rows,
    decisions: rows.filter((r) => r.decisionRight).length,
    causes: rows.filter((r) => r.causeRight).length,
    total: rows.length,
    unexpectedGaps: gaps.filter((g) => !key.cases.some((c) => c.gap === g.ref)).map((g) => g.ref),
  };
}
