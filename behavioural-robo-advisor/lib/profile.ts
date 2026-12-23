/** Scores, rules and the plan. All of it is plain code: the AI cannot change a number here. */
import { SAY } from "./chat";
import { calmIn, nervesState } from "./experiments";
import { targetsOf } from "./goals";
import { isReliedOn, isUneven, moneyOf, spendingOf, suggestedMonths } from "./household";
import { clamp, roundTo, rupees } from "./money";
import { blend, chanceOf, futures, likelyIn, mixFor } from "./portfolio";
import type { Goal, Mix, Player } from "./types";

export const MISMATCH = 20;
export type Level = "low" | "medium" | "high";
export const level = (score: number): Level => (score < 35 ? "low" : score < 65 ? "medium" : "high");

/** What the player said, 0 to 100. Safe answers score low, and answers that leave money invested score high. */
export function saidScore(player: Pick<Player, "say" | "fall">): number {
  const stated = [15, 40, 65, 90][player.say ?? 1];
  if (player.fall === null) return stated;
  // In the order of FALL: move to safety, wait, add money, spend less.
  return Math.round(0.65 * stated + 0.35 * [10, 80, 70, 45][player.fall]);
}
export const saidText = (player: Player) => SAY[player.say ?? 1];

/** What the player did in the games, 0 to 100. Staying calm in a fall counts for more than taking a bet. */
export function didScore(player: Player) {
  const counted = <T,>(tries: readonly T[]) => (player.useLatest ? tries.at(-1) : tries[0]);
  const { boxes, coins, crash } = player.games;
  const [box, coin, fall] = [counted(boxes), counted(coins), counted(crash)];
  const played = box !== undefined && coin !== undefined && fall !== undefined;
  const nerves = nervesState(coin?.often ?? [50], coin?.seldom ?? [50]);
  const bold = Math.round(((box ?? 50) + nerves.average) / 2);
  const calm = Math.round(0.75 * (fall ? calmIn(fall) : 50) + 0.25 * nerves.steadiness);
  return { played, score: Math.round(0.4 * bold + 0.6 * calm), bold, calm, box: box ?? 0, nerves, fall: fall ?? [] };
}

/** How the player reacted to markets in "Life happens", 0 to 100. Null until they have lived through the crash. */
export function liveScore({ life }: Pick<Player, "life">): number | null {
  if (!life.crash) return null;
  const crash = { sell: 5, wait: 35, keep: 80, buy: 95 }[life.crash];
  return Math.round(0.8 * crash + 0.2 * { rebalance: 60, leave: 60, more: 90 }[life.rally ?? "rebalance"]);
}

/** What they can afford to lose, 0 to 100, from their own month. */
export function affordScore(player: Pick<Player, "answers" | "money">) {
  const money = moneyOf(player);
  const spending = spendingOf(money);
  const months = money.savings / Math.max(1, spending);
  const emiShare = money.parts.emi / money.income;
  const spare = money.income - spending;
  const reliedOn = isReliedOn(player.answers);
  const uneven = isUneven(player.answers);
  const full = clamp(Math.round(45 * clamp(months / 6, 0, 1) + 25 * clamp((0.5 - emiShare) / 0.4, 0, 1) + 30 * clamp(spare / money.income / 0.4, 0, 1) - (reliedOn ? 10 : 0) - (uneven ? 10 : 0)));
  // With less than a month saved, one bad week could force a sale, whatever else looks fine.
  const score = months < 1 ? Math.min(30, full) : full;
  return { score, months, emiShare, spare, spending, reliedOn, uneven };
}

/** Savings are assumed to grow with pay, 5% a year. */
export const RAISE = 0.05;
const stepUp = (month: number) => (1 + RAISE) ** Math.floor(month / 12);
const cache = new Map<string, { perMonth: number; perLump: number }>();
/** What 3 in 4 markets make of ₹1 a month, and of ₹1 put in on the first day. */
function growth(mix: Mix, months: number) {
  const key = `${mix.equity}/${mix.gold}/${months}`;
  const known = cache.get(key);
  if (known) return known;
  const monthly = Array.from({ length: months }, (_, m) => stepUp(m));
  const made = { perMonth: likelyIn(futures(monthly, mix, 7)), perLump: likelyIn(futures([1, ...Array<number>(months - 1).fill(0)], mix, 7)) };
  cache.set(key, made);
  return made;
}
/** The first month's saving that reaches a target in 3 of 4 markets. It then rises 5% a year. */
export const monthlyNeeded = (target: number, years: number, mix: Mix, lump = 0) => { const g = growth(mix, years * 12); return Math.max(0, (target - lump * g.perLump) / g.perMonth); };
/** What one goal would need a month at the player's risk level. */
export const goalNeeds = (player: Player, goal: Goal) => monthlyNeeded(targetsOf(goal).middle, goal.years, mixFor(assessRisk(player).final, goal.years));

export type Pot = { id: string; name: string; goal: Goal | null; years: number; mix: Mix; /** Needed in the first month. */ need: number; /** From savings, on the first day. */ lump: number; now: number; steady: number; savings: number[] };

/** Money set aside for things beyond the goals. Assumed not to be needed for ten years. */
const LATER = 10;
/**
 * Decides where each month's money goes. Safety money comes first: all of it until one month is covered, then half until it is full.
 * Goals are paid nearest first, but the nearest can take at most 80% while a later goal still needs something.
 */
function makePots(player: Player, risk: number, safetyTarget: number) {
  const { savings } = moneyOf(player);
  const { spare, spending } = affordScore(player);
  let lumpLeft = Math.max(0, savings - safetyTarget);
  const pots: Pot[] = [];
  const pot = (id: string, name: string, goal: Goal | null, years: number, want: number | null, monthly = 0) => {
    const mix = mixFor(risk, years);
    const lump = want === null ? lumpLeft : Math.min(lumpLeft, want / growth(mix, years * 12).perLump);
    lumpLeft -= lump;
    pots.push({ id, name, goal, years, mix, lump, need: want === null ? monthly : monthlyNeeded(want, years, mix, lump), now: 0, steady: 0, savings: [] });
  };
  if (player.goals.length) {
    [...player.goals].map((g, i) => ({ g, i })).sort((a, b) => a.g.years - b.g.years).forEach(({ g, i }) => pot(`goal${i}`, g.name, g, g.years, targetsOf(g).middle));
    pot("later", "Growing your wealth", null, LATER, null, Infinity);
  } else pot("grow", "Growing your wealth", null, player.grow?.years ?? LATER, null, Math.min(player.grow?.monthly ?? Math.max(0, spare), Math.max(0, spare)));

  let safety = Math.min(savings, safetyTarget);
  let fullAfter = safety >= safetyTarget ? 0 : null as number | null;
  let steadyAt: number | null = fullAfter;
  const first = { safety: 0 };
  const owed = pots.map(() => 0);
  for (let m = 0; m < Math.max(...pots.map((p) => p.years)) * 12; m++) {
    let pool = Math.max(0, spare) * stepUp(m);
    const start = pool;
    if (safety < safetyTarget) {
      const add = Math.min(safetyTarget - safety, safety < spending ? pool : pool / 2);
      safety += add;
      pool -= add;
      if (safety >= safetyTarget - 1) { fullAfter = m + 1; safety = safetyTarget; }
    }
    if (m === 0) first.safety = start - pool;
    const open = pots.map((p) => m < p.years * 12);
    const give = pots.map(() => 0);
    pots.forEach((p, i) => { if (open[i] && p.need !== Infinity) owed[i] += p.need * stepUp(m); });
    // The first pass keeps something for later goals. The second hands out what is left.
    for (const pass of [0, 1]) pots.forEach((p, i) => {
      if (!open[i]) return;
      const wanted = p.need === Infinity ? (pass ? pool : 0) : owed[i] - give[i];
      const others = pass === 0 && pots.some((q, j) => j > i && open[j] && q.need !== Infinity && q.need > 0);
      const x = Math.max(0, Math.min(wanted, others ? pool * 0.8 : pool));
      give[i] += x;
      pool -= x;
    });
    pots.forEach((p, i) => { if (p.need !== Infinity) owed[i] = Math.max(0, owed[i] - give[i]); if (open[i]) p.savings.push(give[i] + (m === 0 ? p.lump : 0)); });
    if (m === 0) pots.forEach((p, i) => (p.now = give[i]));
    if (steadyAt === null && fullAfter !== null && m >= fullAfter) steadyAt = m;
    if (steadyAt === m) pots.forEach((p, i) => (p.steady = give[i] / stepUp(m)));
  }
  // If the safety money never fills, the second half of each month still goes to the goals.
  if (steadyAt === null) pots.forEach((p) => (p.steady = p.now));
  return { pots: pots.filter((p) => p.id !== "later" || p.lump > 0 || p.steady > 0.5 || p.now > 0.5), safetyNow: first.safety, fullAfter };
}

/** Risk only: what they said, what they did, what they can afford, and which of them decides. */
export function assessRisk(player: Player) {
  const said = saidScore(player);
  const did = didScore(player);
  const live = liveScore(player);
  const acted = !did.played ? said : live === null ? did.score : Math.round(0.6 * did.score + 0.4 * live);
  const afford = affordScore(player);
  const mismatch = did.played && Math.abs(said - did.score) > MISMATCH;
  // Games like these are noisy, so a mismatch leads to a question and never to an automatic verdict.
  const lower = Math.min(said, acted);
  const willing = Math.round(!mismatch || player.trust === "between" ? (said + acted) / 2 : player.trust === "said" ? said * 0.75 + acted * 0.25 : player.trust === "did" ? said * 0.25 + acted * 0.75 : lower);
  const suggested = Math.min(willing, afford.score);
  const final = player.dial === null ? suggested : Math.min(player.dial, afford.score);
  const binding: "afford" | "did" | "said" | "own" = player.dial !== null && final !== suggested ? "own" : afford.score < willing ? "afford" : acted < said ? "did" : "said";
  return { said, did, live, acted, afford, mismatch, willing, suggested, final, binding };
}

export type Assessment = ReturnType<typeof assess>;
export function assess(player: Player) {
  const risk = assessRisk(player);
  const money = moneyOf(player);
  const { spare, spending } = risk.afford;
  const safetyMonths = player.safetyMonths ?? suggestedMonths(player.answers);
  const safetyTarget = roundTo(safetyMonths * spending, 1_000);
  const safetyGap = Math.max(0, safetyTarget - money.savings);
  const { pots, safetyNow, fullAfter } = makePots(player, risk.final, safetyTarget);
  const goalPots = pots.filter((p) => p.goal);
  const mix = blend(pots.map((p) => ({ mix: p.mix, weight: p.steady + p.lump / 24 })));
  const needed = goalPots.reduce((sum, p) => sum + p.need, 0);

  const rules: string[] = [];
  if (safetyGap > 0) rules.push(`Safety money comes first. ${rupees(money.savings)} is saved, and ${safetyMonths} months of spending is ${rupees(safetyTarget)}.`);
  if (risk.afford.score < risk.willing) rules.push("Risk was lowered, because a big loss would be hard to absorb with this month's money and savings.");
  if (goalPots.some((p) => p.years <= 3)) rules.push("Money needed within three years stays out of shares.");
  return { ...risk, money, spare, spending, safetyMonths, safetyTarget, safetyGap, safetyNow, fullAfter, pots, goalPots, mix, needed, short: Math.max(0, needed - Math.max(0, spare)), rules };
}

/** A thousand random markets cannot show certainty, so the ends are kept vague. */
export const oddsText = (chance: number) => (chance > 95 ? "more than 95%" : chance < 5 ? "less than 5%" : `${chance}%`);

export type Odds = { pot: Pot; likely: number; put: number; chance: number; /** For the low and high ends of the budget. */ low: number; high: number };
/** Each pot in 1,000 random markets. */
export function oddsFor(player: Player, a = assess(player)): Odds[] {
  return a.pots.map((pot) => {
    const ends = futures(pot.savings, pot.mix, player.seed);
    const t = pot.goal && targetsOf(pot.goal);
    const chance = (target?: number) => (target ? chanceOf(ends, target) : 0);
    return { pot, likely: likelyIn(ends), put: pot.savings.reduce((x, y) => x + y, 0), chance: chance(t?.middle), low: chance(t?.low), high: chance(t?.high) };
  });
}

export type Line = { id: string; name: string; amount: number };
/** This month's leftover money in neat hundreds that add up exactly. */
export function thisMonth(a: Assessment, when: "now" | "steady" = "now"): Line[] {
  const lines = [...(when === "now" ? [{ id: "safety", name: "Safety money", amount: a.safetyNow }] : []), ...a.pots.map((p) => ({ id: p.id, name: p.name, amount: p[when] }))].filter((l) => l.amount >= 50).map((l) => ({ ...l, amount: roundTo(l.amount, 100) }));
  const planned = lines.reduce((sum, l) => sum + l.amount, 0);
  const total = Math.max(0, a.spare);
  // Whatever the comfortable amount leaves out stays with the player.
  if (total - planned > 200) return [...lines, { id: "free", name: "Yours to keep or spend", amount: total - planned }];
  if (lines.length) lines.reduce((most, l) => (l.amount > most.amount ? l : most)).amount += total - planned;
  return lines;
}

/** What a questionnaire on its own would suggest: one mix from the answers, with no look at money, goals or behaviour. The evaluation uses it as the baseline. */
export const questionnaireOnly = (player: Player) => mixFor(saidScore(player), 30);

/** A short name for how they handle risk, from the two halves of the games. */
export function moneyStyle(player: Player): { name: string; line: string } {
  const { bold, calm } = didScore(player);
  const live = player.life.crash;
  const steady = calm >= 55 && live !== "sell";
  if (bold >= 50) return steady ? { name: "Bold and steady", line: "You take chances, and you stay put when things fall." } : { name: "Bold, until it falls", line: "You like a chance to win, and a falling market pulls you out." };
  return steady ? { name: "Careful and steady", line: "You don't chase big wins, and a fall doesn't rattle you." } : { name: "Safety first", line: "You'd rather keep what you have than chase more." };
}
