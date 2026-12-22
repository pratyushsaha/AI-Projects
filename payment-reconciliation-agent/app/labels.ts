import type { Decision, Evidence, EvidenceSource, Gap, Investigation, Ruling } from "../lib/types";

export const DECISION: Record<Decision, { label: string; step: string }> = {
  person: { label: "Needs a person", step: "Look into this before anything else happens." },
  claim: { label: "Claim from gateway", step: "Ask SamplePay to correct it." },
  fix_books: { label: "Fix the books", step: "Record it in the seller's own accounts." },
  close: { label: "Close, explained", step: "No action. Keep the note on file." },
  auto_close: { label: "Closed as rounding", step: "Closed by code, because it is ₹1 or less." },
};
export const CAUSE: Record<Ruling["cause"], string> = {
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
export const SOURCE: Record<EvidenceSource, string> = {
  rate_card: "Rate card",
  gateway_email: "Email from the gateway",
  support_ticket: "Support ticket",
  customer_email: "Email from a customer",
  transaction_note: "Note typed on the transaction",
};

export type Mode = "claude" | "keyword" | "reckless";
export type SignOff = { choice: "approved" | "rejected"; at: string };
export type Item = { gap: Gap; evidence: Evidence[]; investigation?: Investigation; ruling: Ruling };
