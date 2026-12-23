/**
 * Simulated phone and payment signals, the kind a lender such as an NBFC might ask consent to use.
 * Shown only behind an optional link. They change nothing in the plan, and are never used to judge credit.
 */
import { answerTo, isUneven, moneyOf, spendingOf } from "./household";
import { random } from "./random";
import type { Player } from "./types";

export type Signals = { /** Money received in each of the last 12 months. */ income: number[]; /** Bills paid late in the last year. */ late: number; upiDays: number; /** How far a typical month's income is from the average, 0 to 100. */ unevenness: number };

export function signalsFor(player: Player): Signals {
  const next = random(player.seed, "signals");
  const money = moneyOf(player);
  const swing = isUneven(player.answers) ? 0.3 : 0;
  const income = Array.from({ length: 12 }, () => money.income * (1 + swing * (2 * next() - 1)));
  const average = income.reduce((a, b) => a + b, 0) / 12;
  // A thin cushion shows up as late payments near the end of the month.
  const lateChance = money.savings < spendingOf(money) / 2 ? 0.4 : money.savings < spendingOf(money) * 2 ? 0.15 : 0.03;
  return {
    income,
    late: Array.from({ length: 12 }, () => next() < lateChance).filter(Boolean).length,
    upiDays: Math.round([24, 29, 26, 21][answerTo(player.answers, "work") ?? 0] + next() * 2 - 1),
    unevenness: Math.round((income.reduce((sum, x) => sum + Math.abs(x - average), 0) / 12 / average) * 100),
  };
}
