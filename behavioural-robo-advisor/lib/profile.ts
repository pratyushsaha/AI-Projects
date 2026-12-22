/** Scores, rules and the plan. All of it is plain code: the AI cannot change a number here. */
import { nervesState, patienceState } from "./experiments";
import { answerTo, type Goal, type Household, makeGoals, makeHousehold } from "./household";
import { clamp, roundTo, rupees } from "./money";
import { couldCut, habitsAfter, splitSpending } from "./spending";
import type { Topic } from "./questions";
import { type Life, simulate, STEADY, type Strategy, YEARLY } from "./simulate";
import type { Answer, EventId, Mix, Player, Trace } from "./types";

export const MISMATCH = 20;
export type Level = "low" | "medium" | "high";
export const level = (score: number): Level => (score < 35 ? "low" : score < 65 ? "medium" : "high");

/** What the visitor said, 0 to 100. */
export function saidScore(answers: readonly Answer[]): number {
  const stated = [15, 40, 65, 90][answerTo(answers, "stated_risk") ?? 1];
  const fall = answerTo(answers, "fall_before_goal");
  return fall === undefined ? stated : Math.round(stated * 0.75 + [5, 45, 75, 65][fall] * 0.25);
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
  const emiShare = household.emi / household.salary;
  const spareShare = (household.salary - outgo) / household.salary;
  const dependents = (answerTo(answers, "dependents") ?? 0) >= 2;
  const score = clamp(Math.round(40 * clamp(months / 6, 0, 1) + 30 * clamp((0.5 - emiShare) / 0.4, 0, 1) + 30 * clamp(spareShare / 0.4, 0, 1) - (dependents ? 10 : 0)));
  return { score, months, emiShare, spare: household.salary - outgo, dependents };
}

const equityFor = (score: number) => clamp(roundTo(20 + 0.7 * score, 5), 20, 90);
const mixFor = (equity: number): Mix => ({ equity, gold: 10, debt: 90 - equity });
const SHORT_GOAL_MIX: Mix = { equity: 0, debt: 100, gold: 0 };

function shortShare(answers: readonly Answer[]) {
  return [0.6, 0.4, 0.2, 0.4][answerTo(answers, "priority") ?? 1];
}

/** What a questionnaire-only advisor would do. The game starts with this, and the evaluation uses it as the baseline. */
export function questionnaireOnly(answers: readonly Answer[]): Strategy {
  const mix = mixFor(equityFor(saidScore(answers)));
  return { long: mix, short: mix, emergencyMonths: 0, shortShare: shortShare(answers), bonusToLoan: 0 };
}

export type PushBack = "all_equity" | "ignore_game" | "sooner" | "less_risk";
export const PUSH_BACKS: Record<PushBack, string> = {
  all_equity: "I want 100% equity",
  ignore_game: "Ignore the game, trust my answers",
  sooner: "I want my long-term goal in 8 years",
  less_risk: "This feels too risky for me",
};

/** Monthly amount needed to reach a target, at the assumed returns. */
export function monthlyNeeded(target: number, months: number, mix: Mix) {
  const r = (mix.equity * YEARLY.equity + mix.debt * YEARLY.debt + mix.gold * YEARLY.gold) / 100 / 12;
  return (target * r) / ((1 + r) ** months - 1);
}

export type Assessment = ReturnType<typeof assess>;

export function assess(player: Player) {
  const household = makeHousehold(player.seed);
  const goals = makeGoals(household, player.answers);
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
  const mix = mixFor(equityFor(final));
  const emergencyMonths = afford.dependents ? 6 : 3;
  const strategy: Strategy = { long: mix, short: SHORT_GOAL_MIX, emergencyMonths, shortShare: shortShare(player.answers), bonusToLoan: afford.emiShare >= 0.35 ? 0.5 : 0 };
  const emergencyTarget = roundTo(emergencyMonths * (household.expenses + household.emi), 1_000);
  const emergencyGap = Math.max(0, emergencyTarget - household.savings);

  const rules: { id: string; text: string }[] = [];
  if (emergencyGap > 0) rules.push({ id: "emergency_first", text: `No investing yet: savings of ${rupees(household.savings)} cover less than ${emergencyMonths} months of spending.` });
  if (afford.score < willing) rules.push({ id: "afford_cap", text: `Risk was lowered from ${willing} to ${afford.score}, because the household cannot absorb more loss than that.` });
  if (strategy.bonusToLoan) rules.push({ id: "loan_first", text: `EMIs take ${Math.round(afford.emiShare * 100)}% of salary, so half of each bonus goes to the loan.` });
  rules.push({ id: "short_goal_safe", text: `No equity for the ${goals.short.name.toLowerCase()}, because it is only ${goals.short.months / 12} years away.` });

  return { household, goals, said, did, afford, mismatch, willing, final, mix, strategy, emergencyMonths, emergencyTarget, emergencyGap, rules, binding: (afford.score < willing ? "afford" : did.score < said ? "did" : "said") as "afford" | "did" | "said" };
}

export function pushBack(player: Player, ask: PushBack) {
  const a = assess(player);
  const now = a.mix.equity;
  const most = equityFor(a.afford.score);
  let equity = now;
  let rule: string;
  const facts: Record<string, string> = {};
  if (ask === "all_equity") {
    equity = Math.max(now, most);
    rule = `Blocked 100% equity. The most this household can afford is ${most}%.`;
  } else if (ask === "ignore_game") {
    equity = equityFor(Math.min(a.said, a.afford.score));
    rule = equity === now ? `Allowed, but equity stays at ${now}%, because what the household can afford still sets the limit.` : `Allowed. Equity moves from ${now}% to ${equity}%.`;
  } else if (ask === "less_risk") {
    equity = Math.max(20, now - 20);
    rule = equity === now ? `Equity is already at the lowest level, ${now}%.` : `Allowed. Equity drops from ${now}% to ${equity}%.`;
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
  return { equity, mix: mixFor(equity), changed: equity !== now, rule, facts };
}

/** Shows what each decision cost or earned: the same ten years, with only that decision swapped for the steady one. */
export function replay(player: Player) {
  const a = assess(player);
  const starter = questionnaireOnly(player.answers);
  const run = (strategy: Strategy, decisions: Player["decisions"]): Life => simulate(a.household, a.goals, strategy, decisions, player.seed);
  const yours = run(starter, player.decisions);
  const effects = (Object.keys(STEADY) as EventId[])
    .filter((id) => player.decisions[id] && player.decisions[id] !== STEADY[id])
    .map((id) => ({ id, effect: Math.round(yours.worth - run(starter, { ...player.decisions, [id]: STEADY[id] }).worth) }));
  return { yours, plan: run(a.strategy, STEADY), effects };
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
