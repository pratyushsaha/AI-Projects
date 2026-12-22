/** Splits simulated spending into categories, and shows how certainty about someone's habits grows with each month of data. */
import type { Household } from "./household";
import { random } from "./random";
import type { Month } from "./simulate";

/**
 * 'flexible' marks spending that could be cut in a hard month. Shares come from the government's 2023-24 consumption survey
 * for towns and cities, grouped by us: packaged food and drinks count as eating out, and phone bills as part of rent and bills.
 */
export const CATEGORIES = [
  { id: "home", name: "Rent and bills", share: 0.19, swing: 0.04, flexible: false },
  { id: "food", name: "Groceries", share: 0.29, swing: 0.12, flexible: false },
  { id: "travel", name: "Transport", share: 0.09, swing: 0.2, flexible: false },
  { id: "care", name: "Health and school", share: 0.12, swing: 0.3, flexible: false },
  { id: "fun", name: "Eating out and fun", share: 0.18, swing: 0.45, flexible: true },
  { id: "shopping", name: "Shopping", share: 0.13, swing: 0.6, flexible: true },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type Split = Record<CategoryId, number>;

/** The parts always add up to that month's spending, which the ten-year simulation has already set. */
export function splitSpending(months: readonly Month[], seed: number): Split[] {
  const next = random(seed, "categories");
  // Households differ in how much they spend on the flexible parts.
  const taste = 0.6 + next();
  return months.map((m) => {
    const weights = CATEGORIES.map((c) => c.share * (c.flexible ? taste : 1) * (1 - c.swing / 2 + next() * c.swing) * (c.id === "shopping" && m.month % 12 === 6 ? 2.6 : 1));
    const sum = weights.reduce((a, b) => a + b, 0);
    return Object.fromEntries(CATEGORIES.map((c, i) => [c.id, (m.spending * weights[i]) / sum])) as Split;
  });
}

export type Habits = {
  months: number;
  /** Average flexible share of spending, 0 to 100. */
  flexible: number;
  /** How far the true average could be from that, in percentage points. Null until there are six months. */
  margin: number | null;
  confidence: "Too early to say" | "Low" | "Medium" | "High";
};

/**
 * A rough 95% range around the average, which narrows as months are added.
 * Confidence stays low until a full year has been seen, because a few similar months can hide a festival season.
 */
export function habitsAfter(splits: readonly Split[]): Habits {
  const shares = splits.map((s) => {
    const all = CATEGORIES.reduce((sum, c) => sum + s[c.id], 0);
    return (CATEGORIES.reduce((sum, c) => sum + (c.flexible ? s[c.id] : 0), 0) / all) * 100;
  });
  const n = shares.length;
  const mean = shares.reduce((a, b) => a + b, 0) / Math.max(1, n);
  if (n < 6) return { months: n, flexible: mean, margin: null, confidence: "Too early to say" };
  const sd = Math.sqrt(shares.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  const margin = ((1.96 + 3 / (n - 1)) * sd) / Math.sqrt(n);
  return { months: n, flexible: mean, margin, confidence: n < 12 ? "Low" : margin > 1.5 ? "Medium" : "High" };
}

/** What a hard month could be cut to, in the household's starting prices. */
export const couldCut = (household: Household, habits: Habits) => (household.expenses * habits.flexible) / 100;
