/** What the game noticed about one player. Code collects the evidence, the AI joins it up, and each insight shows what it is based on. */
import { rupees } from "./money";
import { assess, goalChances, monthlyNeeded, oddsText, replay } from "./profile";
import { optionsOf, pathFor, QUESTIONS } from "./questions";
import { STEADY } from "./simulate";
import type { Decisions, EventId, Mix, Player } from "./types";

/** After the budget, after both goals, and at the end. Nothing about nerves is said before the ten years, because it could change how someone plays them. */
export type Moment = "month" | "goals" | "you";
export type Evidence = { id: string; text: string };
export type Insight = { title: string; text: string; based_on: string[] };
/** How many insights each moment shows. */
export const WANTED: Record<Moment, number> = { month: 1, goals: 1, you: 3 };

/** What each decision was, in words. */
export const DID: { [K in EventId]: Record<NonNullable<Decisions[K]>, string> } = {
  bonus: { invest: "invested your bonus", save: "kept your bonus as savings", prepay: "put your bonus towards debt", spend: "spent your bonus" },
  tip: { big: "put three months of pay into a hot tip", small: "put half a month of pay into a hot tip", ignore: "ignored a hot tip" },
  crash: { sell: "sold everything when markets crashed", pause: "stopped investing for a year when markets crashed", hold: "changed nothing when markets crashed", buy: "bought more when markets crashed" },
  medical: { cash: "paid the medical bill from savings", sell: "sold investments for the medical bill", loan: "took a loan for the medical bill" },
  delay: { cash: "lived on savings when pay was late", sell: "sold investments when pay was late", card: "used a credit card when pay was late" },
  boom: { all_in: "moved everything into equity in the boom", leave: "stopped rebalancing in the boom", rebalance: "kept to your mix in the boom" },
};
/** A goal's name as it reads after "the". */
export const inWords = (goal: string) => ({ "Own home": "home", "Own shop": "shop", "Child's college": "college fund", "Work by choice": "freedom fund" })[goal] ?? goal.toLowerCase();
/** Some answers are already things people say, with their own quotation marks. */
export const quote = (label: string) => (label.startsWith("“") ? label : `“${label}”`);
const didIn = (id: EventId, decisions: Decisions) => (DID[id] as Record<string, string>)[decisions[id] ?? STEADY[id]!];

const DEBT_ONLY: Mix = { equity: 0, debt: 100, gold: 0 };
const MIDDLE: Mix = { equity: 45, debt: 40, gold: 15 };
const hundred = (n: number) => Math.round(n / 100) * 100;
/** What each goal needs a month, before the plan has set a mix. */
export function needs(player: Player) {
  const { goals, afford } = assess(player);
  const short = hundred(monthlyNeeded(goals.short.target, goals.short.months, DEBT_ONLY));
  const long = hundred(monthlyNeeded(goals.long.target, goals.long.months, MIDDLE));
  return { goals, short, long, both: short + long, spare: afford.spare };
}

/** How long the emergency fund takes if everything left over goes into it. */
function pace(gap: number, spare: number): string {
  const months = spare > 0 ? Math.ceil(gap / spare) : Infinity;
  return months > 60 ? "Putting all of it aside would still take more than 5 years to fill it" : `Putting all of it aside would fill it in about ${months === 1 ? "1 month" : `${months} months`}`;
}

/** Everything an insight may use at this moment, in words the player can check. */
export function evidenceFor(player: Player, moment: Moment): Evidence[] {
  const a = assess(player);
  const h = a.household;
  const said = (topic: keyof typeof QUESTIONS) => {
    const option = player.answers.find((x) => x.topic === topic)?.option;
    return option === undefined ? [] : [{ id: topic, text: `You picked ${quote(optionsOf(topic)[option].label)} when asked: ${QUESTIONS[topic].question}` }];
  };
  const left = { id: "left_over", text: `${rupees(a.afford.spare)} is left over each month` };
  const saved = { id: "savings", text: `${rupees(h.savings)} is saved, enough for ${a.afford.months.toFixed(1)} months of spending and EMI` };

  if (moment === "month") return [
    left, saved,
    { id: "month", text: `${rupees(h.income)} comes in each month and ${rupees(h.expenses)} is spent` },
    ...(h.emi ? [{ id: "loan", text: `${rupees(h.emi)} a month goes to a loan EMI` }] : []),
    ...(a.uneven ? [{ id: "uneven_pay", text: `Pay moves by about ${a.signals.unevenness}% from month to month` }] : [{ id: "steady_pay", text: "Pay is the same every month" }]),
    { id: "emergency_fund", text: `An emergency fund of ${a.emergencyMonths} months would be ${rupees(a.emergencyTarget)}` },
    ...(a.emergencyGap > 0 ? [{ id: "pace", text: pace(a.emergencyGap, a.afford.spare) }] : []),
    ...said("month_end"), ...said("who_calls"),
  ];
  if (moment === "goals") {
    const n = needs(player);
    return [
      { id: "near_goal", text: `${n.goals.short.name}: ${rupees(n.goals.short.target)} in ${n.goals.short.months / 12} years, about ${rupees(n.short)} a month` },
      { id: "big_goal", text: `${n.goals.long.name}: ${rupees(n.goals.long.target)} in ${n.goals.long.months / 12} years, about ${rupees(n.long)} a month` },
      { id: "both", text: `Together they need about ${rupees(n.both)} a month` },
      { ...left, text: `${left.text}. That ${n.both > n.spare ? `is ${rupees(n.both - n.spare)} a month short of what both need` : "covers both"}` },
      ...pathFor(player.answers, []).short.concat(pathFor(player.answers, []).long).flatMap(said),
    ];
  }
  const lives = replay(player);
  const odds = goalChances(player, lives.plan, a.mix);
  const waited = player.patience.filter(Boolean).length;
  return [
    ...(["stated_risk", "extra_money", "fall_before_goal", "experience", "deadline"] as const).flatMap(said),
    { id: "boxes", text: `You opened ${player.boxes} of 100 boxes` },
    { id: "waiting", text: `You waited for more money ${waited} times out of 5` },
    { id: "watching", text: `You invested ${a.did.nerves.watching}% when you saw every result, and ${a.did.nerves.away}% when you saw every third` },
    ...(Object.keys(STEADY) as EventId[]).map((id) => {
      const effect = lives.effects.find((e) => e.id === id)?.effect;
      return { id, text: `You ${didIn(id, player.decisions)}${effect ? `, which ${effect < 0 ? "cost" : "earned"} ${rupees(Math.abs(effect))} in this market` : ""}` };
    }),
    { id: "near_goal", text: `${a.goals.short.name}: the plan has a ${oddsText(odds.short.chance)} chance of reaching it` },
    { id: "big_goal", text: `${a.goals.long.name}, ${a.goals.long.months / 12} years away: the plan has a ${oddsText(odds.long.chance)} chance of reaching it, counting pay rises and yearly bonuses` },
    left, saved,
  ];
}

const FITS = /\b(fits?|fitting|covers?|covered|comfortabl[ey]|enough|room|affordable|on track)\b/i;
const SHORT = /\b(not|cannot|never|only|short|shortfall|gap|less|more than|bigger|smaller|unless|until|if|one|first)\b|n[’']t\b/i;
/** Says no to an insight that claims both goals fit when this month's money falls short of them. */
export function wrongAboutGoals(player: Player, text: string): string | null {
  const n = needs(player);
  if (n.both <= n.spare) return null;
  const wrong = text.split(/(?<=[.!?])\s+/).some((sentence) => FITS.test(sentence) && !SHORT.test(sentence));
  return wrong ? "it said both goals fit, but the money left over each month falls short of what they need" : null;
}

/** Insights written by rules, for when live AI is off. They use the player's own evidence too. */
export function plainInsights(player: Player, moment: Moment): Insight[] {
  const a = assess(player);
  if (moment === "month") {
    if (a.emergencyGap <= 0) return [{ title: "Your safety net is already there", text: `Your savings cover ${a.afford.months.toFixed(1)} months of spending and EMI, and the target here is ${a.emergencyMonths}. So the ${rupees(a.afford.spare)} left over each month can go to your goals.`, based_on: ["savings", "emergency_fund", "left_over"] }];
    const why = a.uneven ? ` The target is ${a.emergencyMonths} months of spending because your pay goes up and down.` : a.afford.dependents ? ` The target is ${a.emergencyMonths} months of spending because everyone at home looks to you.` : "";
    return [{
      title: a.afford.spare / a.household.income < 0.15 ? "One surprise could undo a good month" : "You have room to build a cushion",
      text: `You have ${rupees(a.afford.spare)} left over each month, and the emergency fund comes before your big goal. ${pace(a.emergencyGap, a.afford.spare)}.${why}`,
      based_on: ["left_over", "emergency_fund", "pace", ...(a.uneven ? ["uneven_pay"] : a.afford.dependents ? ["who_calls"] : [])],
    }];
  }
  if (moment === "goals") {
    const n = needs(player);
    const near = inWords(n.goals.short.name);
    const big = inWords(n.goals.long.name);
    const based_on = ["near_goal", "big_goal", "left_over"];
    if (n.both <= n.spare) return [{ title: "Both goals fit in your month", text: `Together they need about ${rupees(n.both)} a month, and you have ${rupees(n.spare)} left over. The main job now is to keep saving when a surprise arrives.`, based_on: ["both", ...based_on] }];
    if (Math.min(n.short, n.long) <= n.spare) {
      const [fits, waits] = n.short <= n.long ? [near, big] : [big, near];
      return [{ title: "One goal fits today, but not both", text: `What is left over covers the ${fits}, but not the ${waits} as well. ${n.short <= n.long ? "The near goal can go first, and pay rises can feed the big one." : "A smaller budget for the near goal would free money for the big one."}`, based_on }];
    }
    return [{ title: "These goals are bigger than your month", text: `Together they need about ${rupees(n.both)} a month, and you have ${rupees(n.spare)} left over. A smaller budget for the ${near}, or more time for the ${big}, would help more than taking extra risk.`, based_on: ["both", ...based_on] }];
  }

  const d = player.decisions;
  const { watching, away } = a.did.nerves;
  const waited = player.patience.filter(Boolean).length;
  const list: (Insight | false)[] = [
    d.crash === "sell" || d.crash === "pause"
      ? { title: "A falling market pulls you out", text: `In the game you ${didIn("crash", d)}. The choice is harder in the moment, so decide now what you will do next time and write it down.`, based_on: ["crash", "stated_risk"] }
      : { title: "You can sit through a fall", text: `In the game you ${didIn("crash", d)}. A long-term plan needs that. Real money feels heavier, so keep an emergency fund to make it easier.`, based_on: ["crash", "savings"] },
    away - watching >= 15 && { title: "Looking less may help you", text: `You invested ${watching}% when you saw every result, and ${away}% when you saw every third. Checking long-term money a few times a year may suit you better than every day.`, based_on: ["watching", "big_goal"] },
    (d.tip === "big" || d.tip === "small" || d.boom === "all_in") && { title: "Other people's wins tempt you", text: `In the game you ${didIn(d.tip === "big" || d.tip === "small" ? "tip" : "boom", d)}. A simple rule can help: wait a week before acting on anything a friend or relative recommends.`, based_on: [d.tip === "big" || d.tip === "small" ? "tip" : "boom", "stated_risk"] },
    waited <= 2 && { title: "Money today feels better than more later", text: `You waited ${waited} times out of 5. Moving savings out on payday, before you can spend them, takes that choice away.`, based_on: ["waiting", "left_over"] },
    (d.delay === "card" || d.medical === "loan") && { title: "Surprises push you to borrow", text: `In the game you ${didIn(d.delay === "card" ? "delay" : "medical", d)}. Borrowing for a surprise costs more than any fund here is expected to earn, so the emergency fund matters more than the mix.`, based_on: [d.delay === "card" ? "delay" : "medical", "savings"] },
    d.tip === "ignore" && { title: "Hot tips do not move you", text: `In the game you ${didIn("tip", d)}. That is worth keeping, because a tip only shows the people who won.`, based_on: ["tip", "boom"] },
    waited > 2 && { title: "You can wait for something better", text: `You waited ${waited} times out of 5. That helps most with the ${inWords(a.goals.long.name)}, which is ${a.goals.long.months / 12} years away.`, based_on: ["waiting", "big_goal"] },
    { title: "Your boxes tell a story too", text: `You opened ${player.boxes} of 100 boxes. ${player.boxes < 50 ? "You stopped before the halfway point, where the average prize is highest, so you gave up some money to feel safe." : "You went to or past the halfway point, where the average prize is highest, so the chance of losing it all did not put you off."}`, based_on: ["boxes", "stated_risk"] },
  ];
  return list.filter((x) => x !== false).slice(0, WANTED.you);
}
