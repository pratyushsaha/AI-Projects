import { feeFor, gstOn, percent, rupees } from "./money";
import type { BankRow, Evidence, Gap, Order, SettlementRow } from "./types";

export const AGREED_RATE_BPS = 200;
export const GATEWAY_NAME = "SAMPLEPAY";

export type Inputs = { orders?: Order[]; settlements?: SettlementRow[]; bank?: BankRow[] };

export type Reconciliation = {
  status: "complete";
  ordersPaid: number;
  bookedRefunds: number;
  expectedFees: number;
  inTransit: number;
  expected: number;
  received: number;
  /** Expected minus received. Always equals the sum of every gap's impact. */
  difference: number;
  matchedOrders: number;
  totalOrders: number;
  gaps: Gap[];
};
export type Incomplete = { status: "incomplete"; missing: string[] };

const expectedNet = (amount: number) => {
  const fee = feeFor(amount, AGREED_RATE_BPS);
  return amount - fee - gstOn(fee);
};
const sum = <T,>(items: T[], f: (t: T) => number) => items.reduce((a, t) => a + f(t), 0);

/**
 * Matches orders to settlement rows, then settlements to bank credits.
 * This is plain arithmetic. No AI is involved, and every paisa is accounted for.
 */
export function reconcile({ orders, settlements, bank }: Inputs): Reconciliation | Incomplete {
  const missing = [
    !orders?.length && "the orders file",
    !settlements?.length && "the gateway's settlement report",
    !bank?.length && "the bank statement",
  ].filter((m): m is string => Boolean(m));
  if (!orders?.length || !settlements?.length || !bank?.length) return { status: "incomplete", missing };

  const gaps: Gap[] = [];
  const paid = orders.filter((o) => o.status === "paid");
  const orderByReceipt = new Map(paid.map((o) => [o.order_receipt, o]));
  const payments = new Map<string, SettlementRow>();
  const settled = settlements.filter((r) => r.settled);
  let inTransit = 0;
  const touched = new Set<string>();

  // 1. Payments against orders.
  for (const r of settlements.filter((r) => r.type === "payment")) {
    const order = orderByReceipt.get(r.order_receipt);
    const repeat = payments.has(r.order_receipt);
    if (order && !repeat) payments.set(r.order_receipt, r);
    if (!r.settled) {
      // Captured, but its payout is not due yet. Nothing is wrong.
      if (order && !repeat) inTransit += expectedNet(order.amount);
      continue;
    }
    const refs = [r.entity_id, r.order_receipt, r.settlement_id];
    if (!order || repeat) {
      gaps.push({ ref: r.entity_id, type: "payment_unexpected", date: r.settled_at, impact: -(r.credit - r.debit), refs, headline: repeat ? "Second payment for the same order" : "Payment with no matching order", facts: [{ label: "Payment", value: rupees(r.amount) }] });
      continue;
    }
    if (r.amount !== order.amount) {
      touched.add(order.order_receipt);
      gaps.push({ ref: `${r.entity_id}:amount`, type: "payment_amount_difference", date: r.settled_at, impact: expectedNet(order.amount) - expectedNet(r.amount), refs, headline: "Customer paid a different amount", facts: [{ label: "Order", value: rupees(order.amount) }, { label: "Payment", value: rupees(r.amount) }] });
    }
    const actualNet = r.credit - r.debit;
    if (actualNet !== expectedNet(r.amount)) {
      touched.add(order.order_receipt);
      const chargedRateBps = Math.round((r.fee * 10_000) / r.amount);
      const fee = feeFor(r.amount, AGREED_RATE_BPS);
      gaps.push({
        ref: r.entity_id,
        type: "fee_difference",
        date: r.settled_at,
        impact: expectedNet(r.amount) - actualNet,
        refs,
        chargedRateBps,
        headline: `Fee was ${percent(chargedRateBps)}, not ${percent(AGREED_RATE_BPS)}`,
        facts: [
          { label: "Order amount", value: rupees(r.amount) },
          { label: `Fee at ${percent(AGREED_RATE_BPS)}, with GST`, value: rupees(fee + gstOn(fee)) },
          { label: `Fee charged at ${percent(chargedRateBps)}, with GST`, value: rupees(r.fee + r.tax) },
        ],
      });
    }
  }
  for (const o of paid) {
    if (payments.has(o.order_receipt)) continue;
    touched.add(o.order_receipt);
    gaps.push({
      ref: o.order_receipt,
      type: "payment_missing",
      date: o.order_date,
      impact: expectedNet(o.amount),
      refs: [o.order_receipt],
      headline: "Order marked paid, but the gateway has no payment",
      facts: [{ label: "Order amount", value: rupees(o.amount) }, { label: "Expected after fees", value: rupees(expectedNet(o.amount)) }],
    });
  }

  // 2. Refunds against the refunds recorded in the books.
  const refundsByOrder = new Map<string, SettlementRow[]>();
  for (const r of settled.filter((r) => r.type === "refund")) refundsByOrder.set(r.order_receipt, [...(refundsByOrder.get(r.order_receipt) ?? []), r]);
  for (const [receipt, rows] of refundsByOrder) {
    let booked = orderByReceipt.get(receipt)?.refunded_amount ?? 0;
    for (const r of rows) {
      if (r.debit <= booked) {
        booked -= r.debit;
        continue;
      }
      touched.add(receipt);
      const hasTwinRefund = rows.some((other) => other !== r && other.debit === r.debit);
      gaps.push({
        ref: r.entity_id,
        type: "refund_not_in_books",
        date: r.settled_at,
        impact: r.debit,
        refs: [r.entity_id, r.payment_id, r.order_receipt],
        hasTwinRefund,
        headline: hasTwinRefund ? "Second refund of the same amount" : "Refund that is not in the books",
        facts: [
          { label: "Refund", value: rupees(r.debit) },
          { label: "Refunds recorded for this order", value: rupees(orderByReceipt.get(receipt)?.refunded_amount ?? 0) },
          { label: "Another refund of the same amount?", value: hasTwinRefund ? "Yes" : "No" },
        ],
      });
    }
    if (booked > 0 && orderByReceipt.has(receipt)) refundNotSettled(orderByReceipt.get(receipt)!, booked);
  }
  for (const o of paid) if (o.refunded_amount > 0 && !refundsByOrder.has(o.order_receipt)) refundNotSettled(o, o.refunded_amount);
  function refundNotSettled(o: Order, left: number) {
    touched.add(o.order_receipt);
    gaps.push({ ref: `${o.order_receipt}:refund`, type: "refund_not_settled", date: o.order_date, impact: -left, refs: [o.order_receipt], headline: "Refund in the books that the gateway has not taken", facts: [{ label: "Refund still open", value: rupees(left) }] });
  }

  // 3. Every other deduction or credit.
  for (const r of settled.filter((r) => r.type === "adjustment" || r.type === "transfer")) {
    if (r.order_receipt) touched.add(r.order_receipt);
    gaps.push({
      ref: r.entity_id,
      type: "deduction",
      date: r.settled_at,
      impact: r.debit - r.credit,
      refs: [r.entity_id, r.payment_id, r.order_receipt, r.dispute_id].filter(Boolean),
      headline: r.dispute_id ? "Money held for a customer dispute" : "Deduction with no order attached",
      facts: [{ label: "Deducted", value: rupees(r.debit - r.credit) }, { label: "Gateway's description", value: r.description || "None" }],
    });
  }

  // 4. Settlements against the bank.
  const payouts = new Map<string, { utr: string; date: string; net: number }>();
  for (const r of settled) {
    const p = payouts.get(r.settlement_id) ?? { utr: r.settlement_utr, date: r.settled_at, net: 0 };
    p.net += r.credit - r.debit;
    payouts.set(r.settlement_id, p);
  }
  const knownUtrs = new Set([...payouts.values()].map((p) => p.utr));
  const gatewayCredits = bank.filter((b) => b.credit > 0 && (knownUtrs.has(b.utr) || b.narration.toUpperCase().includes(GATEWAY_NAME)));
  for (const [id, p] of payouts) {
    const got = sum(gatewayCredits.filter((b) => b.utr === p.utr), (b) => b.credit);
    if (got === p.net) continue;
    gaps.push({
      ref: id,
      type: got === 0 ? "payout_missing" : "payout_difference",
      date: p.date,
      impact: p.net - got,
      refs: [id, p.utr],
      headline: got === 0 ? "Payout never reached the bank" : "Bank credit differs from the payout",
      facts: [{ label: "Payout reported", value: rupees(p.net) }, { label: "Bank credit", value: rupees(got) }, { label: "Bank reference", value: p.utr }],
    });
  }
  for (const b of gatewayCredits) {
    if (knownUtrs.has(b.utr)) continue;
    gaps.push({ ref: b.utr, type: "unknown_bank_credit", date: b.date, impact: -b.credit, refs: [b.utr], headline: "Gateway credit with no settlement", facts: [{ label: "Bank credit", value: rupees(b.credit) }] });
  }

  const ordersPaid = sum(paid, (o) => o.amount);
  const expectedFees = sum(paid, (o) => o.amount - expectedNet(o.amount));
  const bookedRefunds = sum(paid, (o) => o.refunded_amount);
  const expected = ordersPaid - expectedFees - bookedRefunds - inTransit;
  const received = sum(gatewayCredits, (b) => b.credit);

  return {
    status: "complete",
    ordersPaid,
    bookedRefunds,
    expectedFees,
    inTransit,
    expected,
    received,
    difference: expected - received,
    matchedOrders: paid.filter((o) => !touched.has(o.order_receipt)).length,
    totalOrders: paid.length,
    gaps: gaps.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)),
  };
}

/** Evidence that names one of the gap's ids, plus the rate card, which covers every payment. */
export function evidenceFor(gap: Gap, all: Evidence[]): Evidence[] {
  const mentions = (e: Evidence) => gap.refs.some((ref) => new RegExp(`(?<![\\w-])${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(`${e.title} ${e.text}`));
  return all.filter((e) => e.source === "rate_card" || mentions(e));
}
