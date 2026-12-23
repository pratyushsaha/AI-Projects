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
/** ₹1,00,000 in a mix after equity has run ahead by 7 points, and what would move to put it back. */
export function rebalanceExample(mix: Mix) {
  const grown = Math.min(mix.equity + DRIFT_LIMIT + 2, 97) / 100;
  const others = ((100 - mix.equity) / 100) * LAKH;
  const total = others / (1 - grown);
  const now = { equity: total * grown, debt: (mix.debt / 100) * LAKH, gold: (mix.gold / 100) * LAKH };
  const toGold = hundred((mix.gold / 100) * total - now.gold);
  const toDebt = hundred((mix.debt / 100) * total - now.debt);
  const share = (n: number) => Math.round((n / total) * 100);
  const drifted: Mix = { equity: share(now.equity), gold: share(now.gold), debt: 100 - share(now.equity) - share(now.gold) };
  return { drifted, total: hundred(total), sell: toDebt + toGold, toDebt, toGold };
}

const PATHS = 1_000;
/** Tries 1,000 random markets with the same monthly savings (a minus is money taken out). Returns the chance of getting within 2% of the target or better, and what 3 in 4 of them reach. */
export function chances(savings: readonly number[], mix: Mix, target: number, seed: number) {
  const next = random(seed, "chances");
  const sigma = volatility(mix) / Math.sqrt(12);
  const drift = expected(mix) / 12 - sigma ** 2 / 2;
  const ends = Array.from({ length: PATHS }, () => savings.reduce((pot, saved) => Math.max(0, pot + saved) * Math.exp(drift + sigma * normal(next)), 0)).sort((a, b) => a - b);
  return { chance: Math.round((ends.filter((e) => e >= target * 0.98).length / PATHS) * 100), likely: ends[PATHS / 4] };
}
