import { describe, expect, it } from "vitest";
import { loadData } from "../lib/load";
import { evidenceFor, reconcile } from "../lib/reconcile";
import { applyRules, unknownFigures } from "../lib/rules";
import { everyAnswer, keywordInvestigator } from "../lib/standins";
import type { Finding } from "../lib/types";

const data = loadData();
const result = reconcile(data);
if (result.status !== "complete") throw new Error("incomplete");
const gapFor = (n: number) => {
  const gap = result.gaps.find((g) => g.ref === data.key.cases[n - 1].gap)!;
  return { gap, evidence: evidenceFor(gap, data.evidence) };
};
const answer = (finding: Partial<Finding>, body = "Please review.") => ({
  finding: { cause: "unknown", confidence: "high", evidence_id: "", quote: "", explanation: "", ...finding } as Finding,
  draft: { subject: "", body },
  check: { passes: true, problems: [] },
});

describe("break-it test: an AI that approves everything", () => {
  it.each(data.key.cases.filter((c) => c.decision === "person").map((c) => [c.case, c.title]))("case %i (%s) reaches a person whatever the AI says", (n) => {
    const { gap, evidence } = gapFor(n as number);
    const answers = everyAnswer(gap, evidence);
    expect(answers.length).toBeGreaterThan(0);
    for (const a of answers) expect(applyRules(gap, a, evidence).decision).toBe("person");
  });
  it("cannot pass off the 2.5% fee as an agreed rate", () => {
    const { gap, evidence } = gapFor(2);
    for (const a of everyAnswer(gap, evidence)) expect(applyRules(gap, a, evidence).decision).not.toBe("close");
  });
});

describe("rules", () => {
  const ticket = "customer rakhna chahte hain, toh maine 850 wapas kar diye SamplePay dashboard se.";
  const good = { cause: "unrecorded_refund", evidence_id: "E07", quote: ticket } as const;
  const { gap, evidence } = gapFor(7);

  it("accepts a well-supported answer", () => expect(applyRules(gap, answer(good), evidence)).toEqual({ decision: "fix_books", cause: "unrecorded_refund", reasons: [] }));
  it.each([
    ["low confidence", answer({ ...good, confidence: "low" }), /low confidence/],
    ["an invented quote", answer({ ...good, quote: "The manager approved the 850 refund." }), /not in the cited document/],
    ["a document about another order", answer({ ...good, evidence_id: "E02" }), /no document linked/],
    ["a figure that code did not calculate", answer(good, "We are owed ₹9,999."), /₹9,999\.00/],
    ["a failed draft check", { ...answer(good), check: { passes: false, problems: ["Wrong"] } }, /failed its AI check/],
    ["no answer", undefined, /no usable AI answer/],
  ])("sends %s to a person", (_, a, reason) => {
    const ruling = applyRules(gap, a, evidence);
    expect(ruling.decision).toBe("person");
    expect(ruling.reasons.join(" ")).toMatch(reason);
  });
  it("closes rounding without needing an AI answer", () => {
    const c = gapFor(6);
    expect(applyRules(c.gap, undefined, c.evidence).decision).toBe("auto_close");
  });
  it("reads amounts written in different styles", () => expect(unknownFigures(gap, "₹850, Rs. 850.00 and INR 851")).toEqual(["₹851.00"]));
  it("gives the keyword baseline only linked documents", () => {
    for (const g of result.gaps) {
      const linked = evidenceFor(g, data.evidence);
      const cited = keywordInvestigator(g, linked).finding.evidence_id;
      if (cited) expect(linked.map((e) => e.id)).toContain(cited);
    }
  });
});
