import { describe, expect, it } from "vitest";
import { parseOrders } from "../lib/csv";
import { loadData } from "../lib/load";
import { feeFor, gstOn, rupees } from "../lib/money";
import { reconcile, type Inputs, type Reconciliation } from "../lib/reconcile";

const data = loadData();
const run = (inputs: Inputs) => {
  const r = reconcile(inputs);
  if (r.status !== "complete") throw new Error("incomplete");
  return r;
};
const ties = (r: Reconciliation) => expect(r.gaps.reduce((a, g) => a + g.impact, 0)).toBe(r.difference);

describe("arithmetic", () => {
  it("pays out ₹976.40 on a ₹1,000 order at 2% plus 18% GST", () => {
    const fee = feeFor(100_000, 200);
    expect(100_000 - fee - gstOn(fee)).toBe(97_640);
  });
  it("formats rupees the Indian way", () => expect(rupees(12_345_678)).toBe("₹1,23,456.78"));
});

describe("matching", () => {
  const result = run(data);
  it("finds exactly the 10 planted gaps", () => expect(result.gaps.map((g) => g.ref).sort()).toEqual(data.key.cases.map((c) => c.gap).sort()));
  it("explains the whole difference, to the paisa", () => ties(result));
  it("does not treat payouts that are not due yet as missing", () => {
    expect(result.inTransit).toBeGreaterThan(0);
    expect(result.gaps.some((g) => data.settlements.some((s) => !s.settled && s.entity_id === g.ref))).toBe(false);
  });
});

describe("the difference still ties when the files change", () => {
  const change = (f: (d: ReturnType<typeof loadData>) => void) => {
    const copy = structuredClone(data);
    f(copy);
    return run(copy);
  };
  const cases: [string, string, (d: ReturnType<typeof loadData>) => void][] = [
    ["a second payment for one order", "payment_unexpected", (d) => d.settlements.push({ ...d.settlements[0], entity_id: "pay_again" })],
    ["a payment with no order", "payment_unexpected", (d) => d.orders.shift()],
    ["a customer paying the wrong amount", "payment_amount_difference", (d) => void (d.orders[1].amount += 5_000)],
    ["a refund the gateway never took", "refund_not_settled", (d) => void (d.orders[2].refunded_amount = 10_000)],
    ["a gateway credit with no settlement", "unknown_bank_credit", (d) => d.bank.push({ date: "2026-11-12", narration: "NEFT CR-SAMPLEPAY", utr: "X1", debit: 0, credit: 777 })],
  ];
  it.each(cases)("%s", (_, type, f) => {
    const r = change(f);
    expect(r.gaps.some((g) => g.type === type)).toBe(true);
    ties(r);
  });
});

describe("break-it test: missing file", () => {
  it("stops and names exactly what is missing", () => {
    expect(reconcile({ ...data, bank: undefined })).toEqual({ status: "incomplete", missing: ["the bank statement"] });
    expect(reconcile({ ...data, orders: [], settlements: undefined })).toEqual({ status: "incomplete", missing: ["the orders file", "the gateway's settlement report"] });
  });
  it("rejects a file with a missing column or a rupee decimal", () => {
    expect(() => parseOrders("order_receipt,amount\nA,100\n")).toThrow(/refunded_amount/);
    expect(() => parseOrders("order_receipt,amount,refunded_amount,status\nA,10.50,0,paid\n")).toThrow(/whole paise/);
  });
});
