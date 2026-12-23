/** What each AI step is told, and what is shown if the AI is unavailable. Shared by the page and the server. */
import { DID, inWords } from "./insights";
import { rupees } from "./money";
import { assess, goalChances, level, monthlySplit, oddsText, type PushBack, PUSH_BACKS, pushBack, replay } from "./profile";
import { mixForScore, nextTo, type Year } from "./portfolio";
import { allowedTopics, optionsOf, QUESTIONS, REASON_QUESTION, type Topic } from "./questions";
import type { Mix, Player } from "./types";

export type StepInput = { step: "question" | "mismatch" | "explain" | "portfolio"; player: Player } | { step: "pushback"; player: Player; ask: PushBack } | { step: "answer"; player: Player; about: About };
export type StepOutput = { text: string; why: string; topic?: Topic };

/** Questions a player can tap about their own plan. Each one is asked with their own figures. */
export const ABOUT = {
  mix: (player: Player) => `Why only ${assess(player).mix.equity}% in equity?`,
  mattered: () => "Which of my choices mattered most?",
  this_month: () => "What should I do this month?",
} as const;
export type About = keyof typeof ABOUT;

/** What the code knows about each question. The AI puts it in personal words, and it is shown as it is when live AI is off. */
function workedOut(player: Player, about: About): string {
  const a = assess(player);
  if (about === "mix") {
    const lead = { afford: `What the household can afford set the limit: ${a.afford.months.toFixed(1)} months of spending saved, and EMIs taking ${Math.round(a.afford.emiShare * 100)}% of income.`, did: `What you did set the limit: in the game you ${DID.crash[player.decisions.crash ?? "hold"]}.`, said: `What you said set the limit: your answers point to ${level(a.said)} risk.` }[a.binding];
    return `${lead} That puts ${a.mix.equity}% of the long-term money in equity. The money for the ${inWords(a.goals.short.name)} stays out of it altogether.`;
  }
  if (about === "mattered") {
    const top = replay(player).effects.sort((x, y) => Math.abs(y.effect) - Math.abs(x.effect))[0];
    return top ? `You ${(DID[top.id] as Record<string, string>)[player.decisions[top.id]!]}, and that moved your result most. It ${top.effect < 0 ? "cost" : "earned"} ${rupees(Math.abs(top.effect))} compared with the steady choice in the same markets. In another market it could have gone the other way.` : "You made the steady choice at every stop, so no single decision moved your result. That is the main thing to repeat.";
  }
  if (a.afford.spare <= 0) return "Nothing is left over this month, so start with spending or the EMI. The goals can wait until there is some room.";
  const { now, later, spare } = monthlySplit(player, a.mix);
  const [near, big] = [inWords(a.goals.short.name), inWords(a.goals.long.name)];
  if (now) return `Of the ${rupees(spare)} left over, put ${now.near ? `${rupees(now.savings)} into emergency savings and ${rupees(now.near)} towards the ${near}` : "all of it into emergency savings"}. Do it on payday, before it can be spent. The ${big} starts once the fund has ${rupees(a.emergencyGap)} more.`;
  return `The emergency fund is full, so put ${rupees(later.near)} towards the ${near} and ${rupees(spare - later.near)} towards the ${big}. Do it on payday, before it can be spent.`;
}

const chosen = (player: Player) => player.answers.map((a) => ({ about: QUESTIONS[a.topic].about, answer: optionsOf(a.topic)[a.option].label, meaning: optionsOf(a.topic)[a.option].reads }));
const LIMIT = { afford: "what the household can afford", did: "how they behaved", said: "what they said" };

export function factsFor(input: StepInput): Record<string, unknown> {
  const { player } = input;
  if (input.step === "question") {
    const topics = allowedTopics(player.answers.map((a) => a.topic));
    return { answers_so_far: chosen(player), topics_you_may_choose: topics.map((id) => ({ id, about: QUESTIONS[id].about, fixed_answer_options: optionsOf(id).map((o) => o.label) })) };
  }
  const a = assess(player);
  const d = player.decisions;
  const facts: Record<string, unknown> = {
    what_they_said: { risk_level: level(a.said), answers: chosen(player) },
    what_they_did: {
      risk_level: level(a.did.score),
      when_equity_crashed: DID.crash[d.crash ?? "hold"],
      when_a_friend_shared_a_hot_tip: DID.tip[d.tip ?? "ignore"],
      when_markets_boomed: DID.boom[d.boom ?? "rebalance"],
      boxes_opened_out_of_100: player.boxes,
      invested_when_seeing_every_result: `${a.did.nerves.watching}%`,
      invested_when_seeing_every_third_result: `${a.did.nerves.away}%`,
    },
    simulated_household: {
      risk_it_can_afford: level(a.afford.score),
      earns_each_month: rupees(a.household.income),
      income_is_uneven: a.uneven,
      emi: rupees(a.household.emi),
      emi_share_of_income: `${Math.round(a.afford.emiShare * 100)}%`,
      savings: rupees(a.household.savings),
      months_of_spending_saved: a.afford.months.toFixed(1),
      left_over_each_month: rupees(a.afford.spare),
    },
  };
  if (input.step === "mismatch") return facts;
  if (input.step === "portfolio") {
    const { here, there, up } = nextTo(a.mix);
    const year = (y: Year) => ({ mix: { equity_index: `${y.mix.equity}%`, debt: `${y.mix.debt}%`, gold: `${y.mix.gold}%` }, a_typical_year_adds: rupees(y.typical), a_bad_year_about_1_in_20: y.bad > 0 ? `loses ${rupees(y.bad)}` : "roughly breaks even" });
    facts.what_set_the_risk_level = LIMIT[a.binding];
    facts.for_every_rupees_1_00_000_invested = { their_mix: year(here), [up ? "one_step_up" : "one_step_down"]: year(there) };
    if (up) facts.would_the_rules_allow_the_step_up = there.mix.equity <= mixForScore(a.afford.score).equity ? "Yes, the household could afford it" : "No, the household cannot afford that much loss";
    facts.long_term_goal = a.goals.long.name;
    facts.code_worked_out = portfolioText(player, a.mix);
    return facts;
  }
  const odds = goalChances(player, replay(player).plan, a.mix);
  facts.plan = {
    long_term_mix: { equity_index: `${a.mix.equity}%`, debt: `${a.mix.debt}%`, gold: `${a.mix.gold}%` },
    short_term_goal: `${a.goals.short.name}, in debt and savings only`,
    chance_of_reaching_short_term_goal: oddsText(odds.short.chance),
    long_term_goal: a.goals.long.name,
    chance_of_reaching_long_term_goal: oddsText(odds.long.chance),
    emergency_fund_target: `${rupees(a.emergencyTarget)} (${a.emergencyMonths} months of spending)`,
    still_to_save_for_it: rupees(a.emergencyGap),
    rules_applied: a.rules.map((r) => r.text),
    what_set_the_risk_level: LIMIT[a.binding],
  };
  if (input.step === "pushback") {
    const p = pushBack(player, input.ask);
    facts.they_now_say = PUSH_BACKS[input.ask];
    facts.what_the_rules_decided = p.rule;
    facts.mix_after = { equity_index: `${p.mix.equity}%`, debt: `${p.mix.debt}%`, gold: `${p.mix.gold}%` };
    Object.assign(facts, p.facts);
  }
  if (input.step === "answer") {
    facts.they_ask = ABOUT[input.about](player);
    facts.code_worked_out = workedOut(player, input.about);
  }
  return facts;
}

/** Risk against return in words, for a mix that may have changed after a push-back. */
export function portfolioText(player: Player, mix: Mix): string {
  const { here, there, up } = nextTo(mix);
  const lost = (y: Year) => (y.bad > 0 ? `could lose ${rupees(y.bad)}` : "would roughly break even");
  const why = { afford: "what your household can afford sets the limit", did: "your choices in the game set the limit", said: "your own answers set the limit" }[assess(player).binding];
  return `You sit here because ${why}. For every ₹1,00,000 invested, a typical year might add ${rupees(here.typical)}, and a bad one ${lost(here)}. ${up ? "One step up" : "One step down"}, a typical year might add ${rupees(there.typical)}, ${up ? "but" : "and"} a bad one ${lost(there)}.`;
}

/** Written by hand or built from the figures. The page says it was worked out from the player's numbers, and never calls it AI. */
export function prewritten(input: StepInput): StepOutput {
  const { player } = input;
  if (input.step === "question") {
    const topic = allowedTopics(player.answers.map((a) => a.topic))[0];
    return { topic, text: QUESTIONS[topic].question, why: "This is the next question in the standard order." };
  }
  const a = assess(player);
  if (input.step === "mismatch") return { text: REASON_QUESTION, why: `The answers point to ${level(a.said)} risk and the choices to ${level(a.did.score)} risk.` };
  if (input.step === "pushback") {
    const p = pushBack(player, input.ask);
    return { text: p.rule, why: "The rules decide what can change." };
  }
  if (input.step === "portfolio") return { text: portfolioText(player, a.mix), why: "Built from the curve and the scores." };
  if (input.step === "answer") return { text: workedOut(player, input.about), why: "Built from your own choices and figures." };
  const lead = {
    afford: "The household's finances set the limit here, not your nerves.",
    did: "Your choices in the game were more careful than your answers, so the plan leans towards them.",
    said: "Your answers were more careful than your choices, so the plan does not push you further than you asked.",
  }[a.binding];
  const start = a.emergencyGap > 0 ? ` Start by saving ${rupees(a.emergencyGap)} more for emergencies.` : "";
  return { text: `${lead}${start} After that, long-term money goes ${a.mix.equity}% to an equity index, ${a.mix.debt}% to debt and ${a.mix.gold}% to gold.`, why: "Built from the scores and rules." };
}
