/** Works out a simulated household from the scenes. Every estimate can be corrected with a slider. */
import { type Estimate, estimate } from "./goals";
import { roundTo } from "./money";
import type { Topic } from "./questions";
import { random } from "./random";
import type { Answer, Player } from "./types";

export type Household = { income: number; expenses: number; emi: number; loan: number; savings: number; bonusMonths: number; /** Typical monthly swing in income. */ swing: number; work: Work };
export type Goal = Pick<Estimate, "name" | "target" | "months">;
export type Work = "delivery" | "shop" | "salary" | "office";

/** Yearly interest on loans. An assumption: rates vary widely by borrower. */
export const LOAN_RATE = 0.18;
/** Navi's average personal loan and tenure for the six months to September 2026, as reported from its draft prospectus. */
const LOAN = { size: 1_53_000, months: 35 };

/**
 * Starting incomes. Delivery: full-time riders net ₹22,000 to ₹23,000 (Redseer, 2026).
 * Salary: regular wage earners averaged ₹24,217 for men and ₹18,353 for women (PLFS 2025). Shop and office are assumptions.
 */
const WORK: { work: Work; income: number; swing: number; bonus: number }[] = [
  { work: "delivery", income: 22_500, swing: 0.22, bonus: 0.3 },
  { work: "shop", income: 28_000, swing: 0.18, bonus: 0.7 },
  { work: "salary", income: 24_000, swing: 0, bonus: 0.8 },
  { work: "office", income: 60_000, swing: 0, bonus: 1 },
];

export const answerTo = (answers: readonly Answer[], topic: Topic) => answers.find((a) => a.topic === topic)?.option;
export const emiFor = (loan: number, months: number) => (loan * LOAN_RATE) / 12 / (1 - (1 + LOAN_RATE / 12) ** -months);

export function makeHousehold({ seed, answers, nudges }: Pick<Player, "seed" | "answers" | "nudges">): Household {
  const { work, income: base, swing, bonus } = WORK[answerTo(answers, "phone") ?? 2];
  const battery = answerTo(answers, "month_end") ?? 1;
  const income = roundTo(base * [1.25, 1, 0.85][answerTo(answers, "place") ?? 1] * 1.2 ** nudges.income, 500);
  const hasLoan = battery >= 2 || (battery === 1 && random(seed, "loan")() < 0.5);
  const loan = hasLoan ? roundTo(Math.min(LOAN.size, income * 4), 1_000) : 0;
  const emi = roundTo(emiFor(loan, LOAN.months), 100);
  const share = [0.62, 0.72, 0.78, 0.82][battery];
  return { income, emi, loan, swing, work, bonusMonths: bonus, expenses: roundTo(Math.min(income * share, income * 0.97 - emi), 500), savings: roundTo(income * [4, 1.5, 0.4, 0.1][battery], 500) };
}

export function makeGoals(household: Household, { answers, nudges, details }: Pick<Player, "answers" | "nudges" | "details">) {
  return { short: estimate("short", answers, nudges.short, household.expenses, details), long: estimate("long", answers, nudges.long, household.expenses, details) };
}
