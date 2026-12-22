import { roundTo } from "./money";
import { pick, random } from "./random";
import type { Answer } from "./types";
import type { Topic } from "./questions";

export type Household = { salary: number; expenses: number; emi: number; loan: number; savings: number; bonusMonths: number };
export type Goal = { name: string; target: number; months: number };

/** Yearly interest on the household's existing loan. */
export const LOAN_RATE = 0.11;

/** A made-up household for the ten-year game. The visitor's own finances are never asked for. */
export function makeHousehold(seed: number): Household {
  const next = random(seed, "household");
  const salary = pick(next, [45_000, 60_000, 75_000, 90_000, 1_20_000]);
  const emi = roundTo(salary * pick(next, [0, 0.12, 0.2, 0.3, 0.4]), 500);
  const expenses = roundTo(salary * Math.min(0.5 + next() * 0.18, 0.9 - emi / salary), 500);
  const months = pick(next, [30, 48, 66]);
  const r = LOAN_RATE / 12;
  return {
    salary,
    emi,
    expenses,
    loan: Math.round((emi * (1 - (1 + r) ** -months)) / r),
    savings: roundTo((expenses + emi) * pick(next, [0.7, 1.5, 3, 6]), 1_000),
    bonusMonths: pick(next, [0.5, 1, 1.5]),
  };
}

export const answerTo = (answers: readonly Answer[], topic: Topic) => answers.find((a) => a.topic === topic)?.option;

/** Goal sizes scale with the simulated salary, so they are a stretch at every income. The long one is in prices ten years from now. */
export function makeGoals(household: Household, answers: readonly Answer[]): { short: Goal; long: Goal } {
  const s = answerTo(answers, "short_goal") ?? 0;
  const l = answerTo(answers, "long_goal") ?? 0;
  const size = (times: number) => roundTo(household.salary * times, 5_000);
  return {
    short: { name: ["Big trip", "Two-wheeler", "Course", "Family wedding"][s], target: size([1.5, 1.3, 2, 4][s]), months: [24, 24, 36, 36][s] },
    long: { name: ["Home of your own", "Child's education", "Parents' support", "Work by choice"][l], target: size([75, 65, 50, 110][l]), months: 120 },
  };
}
