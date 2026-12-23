/** A first guess at someone's month, from the chat. Every figure can be corrected, and corrected figures are the ones used. */
import type { Topic } from "./chat";
import { clamp, roundTo } from "./money";
import { type Answer, type Money, type Part, PARTS, type Player } from "./types";

export const answerTo = (answers: readonly Answer[], topic: Topic) => answers.find((a) => a.topic === topic)?.option ?? undefined;

export type Tier = "metro" | "mid" | "small";
/**
 * `cost` compares everyday prices with Bengaluru, from the city ranges in Business Today (Numbeo, March 2026) and Square Yards for Jaipur.
 * `home` is the price per square foot: The Realty Today, Q3 2026, and Square Yards for Kolkata. Mid-sized and small towns are ranges we set from Crisil's July 2026 report.
 */
export const CITIES: readonly { name: string; tier: Tier; cost: number; pay: number; home: readonly [number, number] }[] = [
  { name: "Mumbai", tier: "metro", cost: 1.25, pay: 1.1, home: [15_672, 15_672] },
  { name: "Delhi NCR", tier: "metro", cost: 1, pay: 1, home: [12_311, 12_311] },
  { name: "Bengaluru", tier: "metro", cost: 1, pay: 1.1, home: [11_293, 11_293] },
  { name: "Hyderabad", tier: "metro", cost: 0.9, pay: 1, home: [8_732, 8_732] },
  { name: "Pune", tier: "metro", cost: 0.95, pay: 1, home: [8_622, 8_622] },
  { name: "Chennai", tier: "metro", cost: 0.9, pay: 1, home: [10_841, 10_841] },
  { name: "Kolkata", tier: "metro", cost: 0.8, pay: 0.9, home: [6_750, 6_750] },
  { name: "your city", tier: "mid", cost: 0.7, pay: 0.8, home: [6_000, 10_000] },
  { name: "your town", tier: "small", cost: 0.55, pay: 0.65, home: [3_500, 5_500] },
];
/** With no clear answer, assume a mid-sized city. */
export const cityOf = (answers: readonly Answer[]) => CITIES[answerTo(answers, "city") ?? 7];

/** Starting incomes in a big city. Office pay is close to an engineer with five years' experience (Weekday, November 2026). The rest are assumptions. */
const PAY = [70_000, 70_000, 32_000, 20_000];
/** Monthly costs in Bengaluru for one person, a flatshare, a couple and a family. They fit NoBroker's 2026 ranges. */
const COSTS: Record<Exclude<Part, "emi">, number>[] = [
  { home: 20_000, food: 9_000, travel: 4_000, bills: 3_000, fun: 7_000 },
  { home: 12_000, food: 8_000, travel: 4_000, bills: 2_000, fun: 7_000 },
  { home: 30_000, food: 15_000, travel: 7_000, bills: 5_000, fun: 11_000 },
  { home: 32_000, food: 22_000, travel: 9_000, bills: 15_000, fun: 12_000 },
];
export const PART_NAME: Record<Part, string> = { home: "Home and rent", food: "Food and groceries", travel: "Travel", bills: "Bills, health and school", fun: "Shopping and going out", emi: "Loan EMIs" };

/** Bigger incomes are shown in bigger steps, because these are guesses and not records. */
export const stepFor = (income: number) => (income < 40_000 ? 500 : income < 3_00_000 ? 1_000 : 5_000);
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;

export const usualIncome = (answers: readonly Answer[]) => roundTo(PAY[answerTo(answers, "work") ?? 0] * cityOf(answers).pay, 1_000);

export function guessMoney(answers: readonly Answer[], income = usualIncome(answers)): Money {
  const at = (topic: Topic, values: readonly number[], unknown: number) => { const i = answerTo(answers, topic); return i === undefined ? unknown : values[i]; };
  // Going out, shopping and trips are three clues to one thing, so no answer decides it alone.
  const taste = mean([at("friday", [1.5, 1.1, 0.95, 0.5], 1), at("sale", [1.5, 1, 0.7, 0.6], 1), at("weekend", [1.5, 1.1, 0.8, 0.6], 1)]);
  const atHome = answerTo(answers, "home") ?? 0;
  // In a family home, how much of the cost falls on this person depends on who handles the bills.
  const share = atHome >= 2 ? at("bills", [1, 0.6, 0.35, 1], 0.7) : 1;
  // People who earn more spend more, but not in proportion.
  const scale = cityOf(answers).cost * share * clamp((income / usualIncome(answers)) ** 0.5, 0.4, 4);
  const raw = COSTS[atHome];
  const emi = answerTo(answers, "phone") === 2 ? income * 0.07 : 0;
  const wanted = { home: raw.home * scale, food: raw.food * scale, travel: raw.travel * scale, bills: raw.bills * scale, fun: raw.fun * scale * taste };
  const sum = Object.values(wanted).reduce((a, b) => a + b, 0);
  const fit = Math.min(1, (income * 0.85 - emi) / sum);
  const step = stepFor(income);
  const neat = (n: number) => roundTo(n, step);
  const parts = { home: neat(wanted.home * fit), food: neat(wanted.food * fit), travel: neat(wanted.travel * fit), bills: neat(wanted.bills * fit), fun: neat(wanted.fun * fit), emi: neat(emi) };
  // Two clues again: the cracked phone, and how planned the shopping is.
  const months = at("phone", [3.5, 1.2, 0.8, 1.6], 1.5) * at("sale", [0.8, 1.1, 1.2, 1.1], 1);
  return { income, parts, savings: roundTo(PARTS.reduce((a, p) => a + parts[p], 0) * months, step * 5) };
}

export const spendingOf = (money: Money) => PARTS.reduce((sum, p) => sum + money.parts[p], 0);
export const moneyOf = (player: Pick<Player, "answers" | "money">) => player.money ?? guessMoney(player.answers);
/** Business, freelance and gig income goes up and down. */
export const isUneven = (answers: readonly Answer[]) => [1, 2].includes(answerTo(answers, "work") ?? 0);
export const isReliedOn = (answers: readonly Answer[]) => answerTo(answers, "bills") === 0;
export const suggestedMonths = (answers: readonly Answer[]) => (isUneven(answers) || isReliedOn(answers) ? 6 : 3);
