/**
 * Builds the three made-up input files. The output is the same every time.
 * Everything here is fictional: Neelgarh Home, SamplePay and every order.
 */
import { writeFileSync } from "node:fs";
import { feeFor, gstOn } from "../lib/money";

const FIRST_DAY = 2; // 2 November 2026
const DAYS = 12; // orders run from 2 to 13 November
const PER_DAY = 6;
const SETTLE_AFTER_DAYS = 2;
const STATEMENT_ENDS = 14;

// Small seeded generator, so the ordinary orders are varied but repeatable.
let seed = 20261102;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
const date = (day: number) => `2026-11-${String(day).padStart(2, "0")}`;

const PRICES = [799, 1299, 1499, 1899, 2199, 2499, 3499, 4599, 5299, 6499, 8999];
const FIXED: Record<number, { amount: number; method?: string }> = {
  1004: { amount: 12999, method: "card" },
  1007: { amount: 1299 },
  1009: { amount: 6499, method: "card" },
  1015: { amount: 8999, method: "card" },
  1021: { amount: 2199, method: "upi" },
  1026: { amount: 3499 },
  1033: { amount: 3250, method: "upi" },
  1039: { amount: 4599, method: "upi" },
};
const CHARGED_RATE: Record<number, number> = { 1009: 250, 1015: 300 }; // basis points
const NEVER_CAPTURED = new Set([1039]);
const BOOKED_REFUNDS: Record<number, number> = { 1007: 1299, 1021: 2199 };

type Row = Record<string, string | number | boolean>;
const orders: Row[] = [];
const recon: Row[] = [];

const settlementFor = (day: number) =>
  day <= STATEMENT_ENDS
    ? { settled: true, settlement_id: `setl_NG11${String(day).padStart(2, "0")}`, settlement_utr: `SMPL2611${String(day).padStart(2, "0")}001`, settled_at: date(day) }
    : { settled: false, settlement_id: "", settlement_utr: "", settled_at: "" };

for (let d = 0; d < DAYS; d++) {
  for (let i = 0; i < PER_DAY; i++) {
    const n = 1001 + d * PER_DAY + i;
    const day = FIRST_DAY + d;
    const amount = (FIXED[n]?.amount ?? pick(PRICES)) * 100;
    const method = FIXED[n]?.method ?? pick(["upi", "upi", "card", "netbanking"]);
    orders.push({ order_receipt: `NG-${n}`, order_date: date(day), amount, refunded_amount: (BOOKED_REFUNDS[n] ?? 0) * 100, status: "paid" });
    if (NEVER_CAPTURED.has(n)) continue;
    const fee = feeFor(amount, CHARGED_RATE[n] ?? 200);
    const tax = gstOn(fee);
    recon.push({ entity_id: `pay_NG${n}`, type: "payment", debit: 0, credit: amount - fee - tax, amount, fee, tax, created_at: date(day), ...settlementFor(day + SETTLE_AFTER_DAYS), payment_id: "", order_receipt: `NG-${n}`, method, dispute_id: "", description: "" });
  }
}

const deduct = (entity_id: string, type: string, rupees: number, day: number, extra: Row) =>
  recon.push({ entity_id, type, debit: rupees * 100, credit: 0, amount: rupees * 100, fee: 0, tax: 0, created_at: date(day), ...settlementFor(day), payment_id: "", order_receipt: "", method: "", dispute_id: "", description: "", ...extra });

deduct("rfnd_NG1007a", "refund", 1299, 7, { payment_id: "pay_NG1007", order_receipt: "NG-1007" });
deduct("rfnd_NG1021a", "refund", 2199, 8, { payment_id: "pay_NG1021", order_receipt: "NG-1021" });
deduct("rfnd_NG1021b", "refund", 2199, 8, { payment_id: "pay_NG1021", order_receipt: "NG-1021" });
deduct("rfnd_NG1026a", "refund", 850, 9, { payment_id: "pay_NG1026", order_receipt: "NG-1026" });
deduct("rfnd_NG1033a", "refund", 3250, 10, { payment_id: "pay_NG1033", order_receipt: "NG-1033" });
deduct("adj_NG01", "adjustment", 1750, 9, { description: "Misc adj Nov" });
deduct("adj_NG02", "adjustment", 12999, 10, { payment_id: "pay_NG1004", order_receipt: "NG-1004", dispute_id: "disp_NG01", description: "Dispute hold" });

// The bank statement: one credit per settlement, apart from two planted problems.
const bank: Row[] = [
  { date: date(3), narration: "NEFT DR-COURIER CHARGES OCT", utr: "BNK2611030771", debit: 1864000, credit: 0 },
  { date: date(5), narration: "ACH DR-WAREHOUSE RENT NOV", utr: "BNK2611050112", debit: 4500000, credit: 0 },
  { date: date(9), narration: "UPI CR-STALL SALES CRAFT FAIR", utr: "BNK2611090345", debit: 0, credit: 1420000 },
];
const NOT_CREDITED = new Set(["setl_NG1111"]);
const SHORT_BY: Record<string, number> = { setl_NG1106: 40 }; // paise
const totals = new Map<string, { net: number; utr: string; day: string }>();
for (const r of recon) {
  if (!r.settled) continue;
  const t = totals.get(r.settlement_id as string) ?? { net: 0, utr: r.settlement_utr as string, day: r.settled_at as string };
  t.net += (r.credit as number) - (r.debit as number);
  totals.set(r.settlement_id as string, t);
}
for (const [id, t] of totals) {
  if (NOT_CREDITED.has(id)) continue;
  bank.push({ date: t.day, narration: `NEFT CR-${t.utr}-SAMPLEPAY SETTLEMENT-NEELGARH HOME`, utr: t.utr, debit: 0, credit: t.net - (SHORT_BY[id] ?? 0) });
}
bank.sort((a, b) => String(a.date).localeCompare(String(b.date)));

const csv = (rows: Row[]) => [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).join(","))].join("\n") + "\n";
writeFileSync("data/orders.csv", csv(orders));
writeFileSync("data/settlement-report.csv", csv(recon));
writeFileSync("data/bank-statement.csv", csv(bank));
console.log(`${orders.length} orders, ${recon.length} settlement rows, ${bank.length} bank rows`);
