export type Order = { order_receipt: string; order_date: string; amount: number; refunded_amount: number; status: string };

export type SettlementRow = {
  entity_id: string;
  type: "payment" | "refund" | "adjustment" | "transfer";
  debit: number;
  credit: number;
  amount: number;
  fee: number;
  tax: number;
  created_at: string;
  settled: boolean;
  settlement_id: string;
  settlement_utr: string;
  settled_at: string;
  payment_id: string;
  order_receipt: string;
  method: string;
  dispute_id: string;
  description: string;
};

export type BankRow = { date: string; narration: string; utr: string; debit: number; credit: number };

export type EvidenceSource = "rate_card" | "gateway_email" | "support_ticket" | "customer_email" | "transaction_note";
export type Evidence = { id: string; source: EvidenceSource; date: string; title: string; text: string };

export type GapType =
  | "payout_missing"
  | "payout_difference"
  | "unknown_bank_credit"
  | "payment_missing"
  | "payment_unexpected"
  | "payment_amount_difference"
  | "fee_difference"
  | "refund_not_in_books"
  | "refund_not_settled"
  | "deduction";

export type Gap = {
  /** The settlement, payment, refund or order this gap is about. */
  ref: string;
  type: GapType;
  date: string;
  /** Expected minus received, in paise. Positive means the seller got less than expected. */
  impact: number;
  headline: string;
  /** Figures worked out in code. The AI may read them but never calculates its own. */
  facts: { label: string; value: string }[];
  /** Every id that links this gap to evidence. */
  refs: string[];
  chargedRateBps?: number;
  hasTwinRefund?: boolean;
};

export const CAUSES = [
  "payout_failed",
  "fee_overcharge",
  "agreed_rate",
  "duplicate_refund",
  "unrecorded_refund",
  "payment_reversed",
  "chargeback",
  "unknown",
] as const;
export type Cause = (typeof CAUSES)[number];

export type Finding = {
  cause: Cause;
  confidence: "high" | "medium" | "low";
  evidence_id: string;
  quote: string;
  explanation: string;
};

export type Draft = { subject: string; body: string };
export type DraftCheck = { passes: boolean; problems: string[] };

/** What the AI (or a stand-in) said about one gap, before any rule is applied. */
export type Investigation = {
  finding: Finding;
  draft: Draft;
  check: DraftCheck;
  /** What the Investigator chose to search and open, in order. Missing if code handed it the documents. */
  lookups?: Lookup[];
  /** The exact text each AI agent was sent, so the page can show it. */
  sent?: Record<Agent, string>;
};
export type Agent = "investigator" | "writer" | "checker";
export type Lookup = { tool: "search" | "open" | "records"; query: string; /** Ids of the documents found or opened. */ documents: string[]; /** How many rows of the files came back. */ rows?: number };

export type Decision = "auto_close" | "close" | "fix_books" | "claim" | "person";

export type Ruling = {
  decision: Decision;
  cause: Cause | "rounding";
  /** Which rules sent this to a person. Empty when nothing was overruled. */
  reasons: string[];
};
