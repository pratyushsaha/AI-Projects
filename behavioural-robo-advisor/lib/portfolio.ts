/**
 * Modern portfolio theory (Markowitz, 1952): for each amount of ups and downs, find the mix with the best expected return.
 * Each goal gets its own mix, as in "Portfolio Optimization with Mental Accounts" (Das, Markowitz, Scheid and Statman, 2010).
 */
import { normal, random } from "./random";
import type { Mix } from "./types";

export const ASSETS = ["equity", "debt", "gold"] as const;

/**
 * Expected yearly returns. Set below the 20-year history to July 2026 (equity 12.1%, debt 7.6%, gold 13.7%, FundsIndia),
 * because gold's recent run in particular may not repeat. Assumptions, not forecasts.
 */
export const RETURN = { equity: 0.11, debt: 0.07, gold: 0.08 } as const;
/** Yearly standard deviation and correlations, April 2005 to December 2024: Nifty 50 TRI, Nifty Composite Debt and gold in rupees (HDFC Mutual Fund, January 2025). */
export const SPREAD = { equity: 0.175, debt: 0.025, gold: 0.145 } as const;
export const CORRELATION = { equity: { equity: 1, debt: 0.08, gold: -0.05 }, debt: { equity: 0.08, debt: 1, gold: -0.03 }, gold: { equity: -0.05, debt: -0.03, gold: 1 } } as const;
/** Without limits, small changes in the assumptions swing the answer, so gold is capped and some debt is always kept. */
export const LIMITS = { mostGold: 15, leastDebt: 10 } as const;

export const expected = (mix: Mix) => ASSETS.reduce((sum, a) => sum + (mix[a] / 100) * RETURN[a], 0);
export const volatility = (mix: Mix) => Math.sqrt(ASSETS.reduce((sum, a) => sum + ASSETS.reduce((s, b) => s + (mix[a] / 100) * (mix[b] / 100) * SPREAD[a] * SPREAD[b] * CORRELATION[a][b], 0), 0));

export type Point = { mix: Mix; risk: number; reward: number };
/** Every allowed whole-percent mix that no other allowed mix beats on both risk and return. */
export const FRONTIER: readonly Point[] = (() => {
  const all: Point[] = [];
  for (let equity = 0; equity <= 100 - LIMITS.leastDebt; equity++)
    for (let gold = 0; gold <= Math.min(LIMITS.mostGold, 100 - LIMITS.leastDebt - equity); gold++) {
      const mix = { equity, gold, debt: 100 - equity - gold };
      all.push({ mix, risk: volatility(mix), reward: expected(mix) });
    }
  all.sort((a, b) => a.risk - b.risk || b.reward - a.reward);
  let best = -Infinity;
  return all.filter((p) => p.reward > best + 1e-9 && ((best = p.reward), true));
})();

/** A risk score of 0 allows a 3% typical yearly swing, and 100 allows 15%. */
export const riskBudget = (score: number) => 0.03 + (0.12 * Math.min(100, Math.max(0, score))) / 100;
export const bestMix = (budget: number): Mix => (FRONTIER.findLast((p) => p.risk <= budget + 1e-9) ?? FRONTIER[0]).mix;
export const mixForScore = (score: number) => bestMix(riskBudget(score));
/** Money needed soon stays out of equity. After three years the cap rises by 12 points a year, up to the overall limit. */
export const equityCap = (years: number) => (years <= 3 ? 0 : Math.min(100 - LIMITS.leastDebt, (years - 2) * 12));
/** The best mix for a goal: within the player's risk level, and safe enough for the time left. */
export function mixFor(score: number, years: number): Mix {
  const cap = equityCap(years);
  if (cap === 0) return { equity: 0, debt: 100, gold: 0 };
  return (FRONTIER.findLast((p) => p.risk <= riskBudget(score) + 1e-9 && p.mix.equity <= cap) ?? FRONTIER[0]).mix;
}

const LAKH = 1_00_000;
const hundred = (n: number) => Math.round(n / 100) * 100;
export type Year = { mix: Mix; swing: number; typical: number; /** Lost in a bad year, about 1 in 20. A minus means even that year ends with a small gain. */ bad: number };
/** What a year could look like for each ₹1,00,000 in a mix, at the assumed returns. */
export function yearOf(mix: Mix): Year {
  const swing = volatility(mix);
  return { mix, swing, typical: hundred(expected(mix) * LAKH), bad: hundred((1.645 * swing - expected(mix)) * LAKH) };
}
/** A mix next to the one a step further up the curve, or a step down for someone already near the top. A step is 20 points of risk score. */
export function nextTo(mix: Mix): { here: Year; there: Year; up: boolean } {
  const step = riskBudget(20) - riskBudget(0);
  const higher = bestMix(volatility(mix) + step);
  const up = higher.equity - mix.equity >= 5;
  return { here: yearOf(mix), there: yearOf(up ? higher : bestMix(volatility(mix) - step)), up };
}
/** The swing if equity, debt and gold always moved together. The gap between this and the real one is what mixing gives you. */
export const swingUnmixed = (mix: Mix) => ASSETS.reduce((sum, a) => sum + (mix[a] / 100) * SPREAD[a], 0);

/** Selling to rebalance comes last, once a part has drifted by more than this many points. */
export const DRIFT_LIMIT = 5;
const PATHS = 1_000;
/** Tries 1,000 random markets with the same monthly savings. Returns what each one ends with, smallest first. */
export function futures(savings: readonly number[], mix: Mix, seed: number): number[] {
  const next = random(seed, "chances");
  const sigma = volatility(mix) / Math.sqrt(12);
  const drift = expected(mix) / 12 - sigma ** 2 / 2;
  return Array.from({ length: PATHS }, () => savings.reduce((pot, saved) => (pot + saved) * Math.exp(drift + sigma * normal(next)), 0)).sort((a, b) => a - b);
}
/** The chance, in percent, of getting within 2% of the target or better. */
export const chanceOf = (ends: readonly number[], target: number) => Math.round((ends.filter((e) => e >= target * 0.98).length / ends.length) * 100);
/** What 3 in 4 markets reach. */
export const likelyIn = (ends: readonly number[]) => ends[Math.floor(ends.length / 4)];
/** The mix of everything together, weighted by how much money goes to each part. */
export function blend(parts: readonly { mix: Mix; weight: number }[]): Mix {
  const total = parts.reduce((sum, p) => sum + p.weight, 0);
  if (total <= 0) return parts.at(-1)?.mix ?? { equity: 0, debt: 100, gold: 0 };
  const of = (asset: keyof Mix) => Math.round(parts.reduce((sum, p) => sum + p.mix[asset] * p.weight, 0) / total);
  const [equity, gold] = [of("equity"), of("gold")];
  return { equity, gold, debt: 100 - equity - gold };
}
