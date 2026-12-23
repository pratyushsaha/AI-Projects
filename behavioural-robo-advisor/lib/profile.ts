/** Scores, rules and the plan. All of it is plain code: the AI cannot change a number here. */
import { nervesState, patienceState } from "./experiments";
import { answerTo, type Goal, type Household, LOAN_RATE, makeGoals, makeHousehold } from "./household";
import type { Estimate } from "./goals";
import { clamp, roundTo, rupees } from "./money";
import { chances, expected, mixForScore } from "./portfolio";
import { signalsFor, UNEVEN } from "./signals";
import { couldCut, habitsAfter, splitSpending } from "./spending";
import type { Topic } from "./questions";
import { type Life, simulate, STEADY, type Strategy } from "./simulate";
import type { Answer, EventId, Mix, Player, Trace } from "./types";

export const MISMATCH = 20;
export type Level = "low" | "medium" | "high";
export const level = (score: number): Level => (score < 35 ? "low" : score < 65 ? "medium" : "high");

/** What the visitor said, 0 to 100. */
export function saidScore(answers: readonly Answer[]): number {
  const stated = [15, 40, 65, 90][answerTo(answers, "stated_risk") ?? 1];
  const others = ([["extra_money", [20, 35, 60, 95]], ["fall_before_goal", [5, 45, 75, 65]], ["experience", [15, 25, 45, 80]]] as const).flatMap(([topic, scores]) => {
    const option = answerTo(answers, topic);
    return option === undefined ? [] : [scores[option]];
  });
  const each = 0.2;
  return Math.round(stated * (1 - each * others.length) + others.reduce((sum: number, x) => sum + x * each, 0));
}

/** What the visitor did, 0 to 100. Staying calm in a fall counts for more than taking a bet. */
export function didScore(player: Player) {
  const nerves = nervesState(player.often, player.seldom);
  const { tip = "ignore", crash = "hold", boom = "rebalance" } = player.decisions;
  const boldness = Math.round(0.35 * player.boxes + 0.35 * nerves.average + 0.15 * { big: 95, small: 60, ignore: 30 }[tip] + 0.15 * { all_in: 95, leave: 55, rebalance: 40 }[boom]);
  const calm = Math.round(0.7 * { sell: 5, pause: 35, hold: 80, buy: 95 }[crash] + 0.3 * nerves.steadiness);
  return { score: Math.round(0.4 * boldness + 0.6 * calm), boldness, calm, patience: patienceState(player.patience).score, nerves };
}

/** What the household can afford to lose, 0 to 100. */
export function affordScore(household: Household, answers: readonly Answer[]) {
  const outgo = household.expenses + household.emi;
  const months = household.savings / outgo;
  const emiShare = household.emi / household.income;
  const spareShare = (household.income - outgo) / household.income;
  const dependents = answerTo(answers, "who_calls") === 0;
  const score = clamp(Math.round(40 * clamp(months / 6, 0, 1) + 30 * clamp((0.5 - emiShare) / 0.4, 0, 1) + 30 * clamp(spareShare / 0.4, 0, 1) - (dependents ? 10 : 0)));
  return { score, months, emiShare, spare: household.income - outgo, dependents };
}

const SHORT_GOAL_MIX: Mix = { equity: 0, debt: 100, gold: 0 };

/** The near goal gets the share of spare money it needs, within limits, so the long goal is never starved or forced to wait. */
function shortShare(household: Household, short: Goal) {
  const spare = Math.max(1, household.income - household.expenses - household.emi);
  return clamp(monthlyNeeded(short.target, short.months, SHORT_GOAL_MIX) / spare, 0.2, 0.7);
}

/** What a questionnaire-only advisor would do. The game starts with this, and the evaluation uses it as the baseline. */
export function questionnaireOnly(player: Player): Strategy {
  const household = makeHousehold(player);
  const mix = mixForScore(saidScore(player.answers));
  return { long: mix, short: mix, emergencyMonths: 0, shortShare: shortShare(household, makeGoals(household, player).short), bonusToLoan: 0 };
}

export type Split = { savings: number; near: number } & Mix;
/** Where this month's leftover money goes, in rupees, following the same order as the ten-year plan. `now` is null once the emergency fund is full. */
export function monthlySplit(player: Player, mix: Mix): { spare: number; now: Split | null; later: Split } {
  const a = assess(player);
  const spare = Math.max(0, a.afford.spare);
  const hundred = (n: number) => roundTo(n, 100);
  // With one month saved, half goes to the goal that is due soon. Before that, everything goes to savings.
  const oneMonth = a.household.expenses + a.household.emi;
  const nearNow = a.household.savings > oneMonth ? hundred(spare / 2) : 0;
  const near = hundred(spare * a.strategy.shortShare);
  const long = spare - near;
  const [equity, gold] = [hundred((long * mix.equity) / 100), hundred((long * mix.gold) / 100)];
  return {
    spare,
    now: a.emergencyGap > 0 ? { savings: spare - nearNow, near: nearNow, equity: 0, debt: 0, gold: 0 } : null,
    later: { savings: 0, near, equity, gold, debt: long - equity - gold },
  };
}

export type PushBack = "all_equity" | "ignore_game" | "sooner" | "less_risk";
export const PUSH_BACKS: Record<PushBack, string> = {
  all_equity: "I want 100% equity",
  ignore_game: "Ignore the game, trust my answers",
  sooner: "I want my long-term goal in 8 years",
  less_risk: "This feels too risky for me",
};

/** Monthly amount needed to reach a target, at the expected return. */
export function monthlyNeeded(target: number, months: number, mix: Mix) {
  const r = expected(mix) / 12;
  return (target * r) / ((1 + r) ** months - 1);
}

export type Assessment = ReturnType<typeof assess>;

export function assess(player: Player) {
  const household = makeHousehold(player);
  const goals = makeGoals(household, player);
  const signals = signalsFor(household, player.seed);
  const said = saidScore(player.answers);
  const did = didScore(player);
  const afford = affordScore(household, player.answers);
  const mismatch = Math.abs(said - did.score) > MISMATCH;

  // Experiments like these are noisy, so a mismatch leads to a question and never to an automatic verdict.
  const lower = Math.min(said, did.score);
  const willing = Math.round(
    !mismatch || player.reason === 1 ? (said + did.score) / 2 : player.reason === 0 ? said * 0.25 + did.score * 0.75 : player.reason === 2 ? lower + Math.abs(said - did.score) * 0.25 : lower,
  );
  const final = Math.min(willing, afford.score);
  const mix = mixForScore(final);
  const uneven = signals.unevenness > UNEVEN;
  const emergencyMonths = afford.dependents || uneven ? 6 : 3;
  const strategy: Strategy = { long: mix, short: SHORT_GOAL_MIX, emergencyMonths, shortShare: shortShare(household, goals.short), bonusToLoan: household.loan > 0 ? 0.5 : 0 };
  const emergencyTarget = roundTo(emergencyMonths * (household.expenses + household.emi), 1_000);
  const emergencyGap = Math.max(0, emergencyTarget - household.savings);
  /** Savings beyond the emergency fund, which can go to the goals now. */
  const extraSavings = Math.max(0, household.savings - emergencyTarget);

  const rules: { id: string; text: string }[] = [];
  if (emergencyGap > 0) rules.push({ id: "emergency_first", text: `Savings first: ${rupees(household.savings)} covers less than ${emergencyMonths} months of spending and EMI, so nothing goes to the long-term goal yet.` });
  if (uneven) rules.push({ id: "uneven_income", text: `The simulated phone data shows income moving about ${signals.unevenness}% from month to month, so the emergency fund is 6 months and not 3.` });
  if (afford.score < willing) rules.push({ id: "afford_cap", text: `Risk was lowered from ${willing} to ${afford.score}, because the household cannot absorb more loss than that.` });
  if (strategy.bonusToLoan) rules.push({ id: "loan_first", text: `The loan costs ${LOAN_RATE * 100}% a year, more than any mix here is expected to earn, so half of each bonus goes to it.` });
  rules.push({ id: "short_goal_safe", text: `No equity for the ${goals.short.name.toLowerCase()}, because it is only ${goals.short.months / 12} years away.` });

  return { household, goals, signals, uneven, said, did, afford, mismatch, willing, final, mix, strategy, emergencyMonths, emergencyTarget, emergencyGap, extraSavings, rules, binding: (afford.score < willing ? "afford" : did.score < said ? "did" : "said") as "afford" | "did" | "said" };
}

export function pushBack(player: Player, ask: PushBack) {
  const a = assess(player);
  const now = a.mix.equity;
  let mix = a.mix;
  let rule: string;
  const facts: Record<string, string> = {};
  if (ask === "all_equity") {
    mix = mixForScore(Math.max(a.final, a.afford.score));
    rule = `Blocked 100% equity. The most this household can afford is ${mix.equity}%.`;
  } else if (ask === "ignore_game") {
    mix = mixForScore(Math.min(a.said, a.afford.score));
    rule = mix.equity === now ? `Allowed, but equity stays at ${now}%, because what the household can afford still sets the limit.` : `Allowed. Equity moves from ${now}% to ${mix.equity}%.`;
  } else if (ask === "less_risk") {
    mix = mixForScore(a.final - 25);
    rule = mix.equity === now ? `Equity is already at the lowest level, ${now}%.` : `Allowed. Equity drops from ${now}% to ${mix.equity}%.`;
  } else {
    const ten = roundTo(monthlyNeeded(a.goals.long.target, 120, a.mix), 100);
    const eight = roundTo(monthlyNeeded(a.goals.long.target, 96, a.mix), 100);
    facts.needed_monthly_for_10_years = rupees(ten);
    facts.needed_monthly_for_8_years = rupees(eight);
    facts.spare_each_month_now = rupees(a.afford.spare);
    const spent = splitSpending(replay(player).yours.months, player.seed);
    facts.flexible_spending_each_month = `${rupees(roundTo(couldCut(a.household, habitsAfter(spent)), 100))} on shopping, eating out and fun`;
    rule = `The mix stays the same. Taking more risk to finish sooner is not allowed; saving more is. It needs ${rupees(eight)} a month instead of ${rupees(ten)}.`;
  }
  return { equity: mix.equity, mix, changed: mix.equity !== now, rule, facts };
}

/** Shows what each decision cost or earned: the same ten years, with only that decision swapped for the steady one. */
export function replay(player: Player) {
  const a = assess(player);
  const starter = questionnaireOnly(player);
  const run = (strategy: Strategy, decisions: Player["decisions"]): Life => simulate(a.household, a.goals, strategy, decisions, player.seed);
  const yours = run(starter, player.decisions);
  const effects = (Object.keys(STEADY) as EventId[])
    .filter((id) => player.decisions[id] && player.decisions[id] !== STEADY[id])
    .map((id) => ({ id, effect: Math.round(yours.worth - run(starter, { ...player.decisions, [id]: STEADY[id] }).worth) }));
  return { yours, plan: run(a.strategy, STEADY), effects };
}

/** A thousand random markets cannot show certainty, so the ends are kept vague. */
export const oddsText = (chance: number) => (chance > 95 ? "more than 95%" : chance < 5 ? "less than 5%" : `${chance}%`);

/** The chance of reaching each goal on the plan: the same monthly savings, tried in 1,000 random markets. */
export function goalChances(player: Player, plan: Life, longMix: Mix) {
  const { goals, strategy } = assess(player);
  const odds = (goal: Estimate, which: "short" | "long", mix: Mix) => {
    const { chance, likely } = chances(plan.months.slice(0, goal.months).map((m) => m.added[which]), mix, goal.target, player.seed);
    // The same money in today's prices, which is easier to compare with a budget.
    return { chance, likely, likelyToday: (likely * goal.today) / goal.target };
  };
  return { short: odds(goals.short, "short", strategy.short), long: odds(goals.long, "long", longMix) };
}

export function traceFor(player: Player): Record<"boxes" | "patience" | "nerves", Trace> {
  const d = didScore(player);
  return {
    boxes: { by: "Code", text: `Opened ${player.boxes} of 100 boxes. A player who only cared about the average would stop at 50.` },
    patience: { by: "Code", text: `Patience score: ${d.patience} of 100, from five choices.` },
    nerves: { by: "Code", text: `Invested ${d.nerves.watching}% when seeing every result and ${d.nerves.away}% when seeing every third.` },
  };
}
export type { Goal, Household, Topic };
