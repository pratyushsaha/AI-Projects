/**
 * Simulated phone and payment signals, the kind a lender such as an NBFC might ask consent to use.
 * Used here for one thing only: how large the emergency fund should be. Never for judging credit.
 */
import type { Household } from "./household";
import { random } from "./random";

export type Signals = {
  /** Money received in each of the last 12 months. */
  income: number[];
  /** Days after the due date that each phone recharge and power bill was paid. Zero is on time. */
  recharge: number[];
  bill: number[];
  upiDays: number;
  apps: { name: string; share: number }[];
  /** How far a typical month's income is from the average, 0 to 100. */
  unevenness: number;
};
/** Above this, income counts as uneven and the emergency fund doubles from 3 months to 6. */
export const UNEVEN = 3;

const APPS: Record<Household["work"], Signals["apps"]> = {
  delivery: [{ name: "Work and maps", share: 46 }, { name: "Short videos", share: 24 }, { name: "Chat", share: 18 }, { name: "Payments", share: 12 }],
  shop: [{ name: "Chat with customers", share: 34 }, { name: "Payments", share: 28 }, { name: "Short videos", share: 24 }, { name: "Stock orders", share: 14 }],
  salary: [{ name: "Short videos", share: 36 }, { name: "Chat", share: 30 }, { name: "Shopping", share: 18 }, { name: "Payments", share: 16 }],
  office: [{ name: "Work", share: 38 }, { name: "Chat", share: 24 }, { name: "Food and shopping", share: 22 }, { name: "Payments", share: 16 }],
};

export function signalsFor(household: Household, seed: number): Signals {
  const next = random(seed, "signals");
  const income = Array.from({ length: 12 }, () => household.income * (1 + household.swing * (2 * next() - 1)));
  const average = income.reduce((a, b) => a + b, 0) / 12;
  // A thin cushion shows up as late payments near the end of the month.
  const lateChance = household.savings < household.expenses / 2 ? 0.4 : household.savings < household.expenses * 2 ? 0.15 : 0.03;
  const lateDays = () => Array.from({ length: 12 }, () => (next() < lateChance ? 1 + Math.floor(next() * 7) : 0));
  return {
    income,
    recharge: lateDays(),
    bill: lateDays(),
    upiDays: Math.round({ delivery: 26, shop: 29, salary: 20, office: 24 }[household.work] + next() * 2 - 1),
    apps: APPS[household.work],
    unevenness: Math.round((income.reduce((sum, x) => sum + Math.abs(x - average), 0) / 12 / average) * 100),
  };
}
