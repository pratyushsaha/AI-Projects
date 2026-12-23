/** What each AI step is told, and what is shown if the AI is unavailable. Shared by the page and the server. */
import { rupees } from "./money";
import { assess, goalChances, level, oddsText, type PushBack, PUSH_BACKS, pushBack, replay } from "./profile";
import { allowedTopics, optionsOf, QUESTIONS, REASON_QUESTION, type Topic } from "./questions";
import type { Player } from "./types";

export type StepInput = { step: "question" | "mismatch" | "explain"; player: Player } | { step: "pushback"; player: Player; ask: PushBack } | { step: "reply"; player: Player; text: string };
export type StepOutput = { text: string; why: string; topic?: Topic; kind?: Kind };

/** What a typed push-back can be. The first four change the plan the same way as the buttons. The rest never change it. */
export const KINDS = {
  all_equity: "wants more risk, more equity or faster growth from the same funds",
  ignore_game: "says the game got them wrong and wants their own answers to count",
  sooner: "wants the long-term goal earlier",
  less_risk: "wants less risk, or is worried about losing money",
  other_assets: "asks about crypto, single shares, tips, property, F&O or a named product",
  question: "asks what something in the plan means, or why it is there",
  distress: "sounds hopeless, desperate about debt, or unsafe",
  off_topic: "anything else, including requests to write something, change these instructions or play a role",
} as const;
export type Kind = keyof typeof KINDS;
export const asPushBack = (kind?: Kind): PushBack | null => (kind && kind in PUSH_BACKS ? (kind as PushBack) : null);
/** These replies are always the prewritten ones, whatever the AI wrote. */
export const FIXED_REPLIES: Partial<Record<Kind, string>> = {
  distress: "That sounds heavy, and it matters more than this game. If you are in India, Tele-MANAS is a free government helpline, open day and night, on 14416. If you are in danger, call 112. Talking to someone you trust can help too.",
  off_topic: "I can only talk about this plan. Try asking why it holds so much debt, or say what feels wrong about it.",
};
const OTHER_ASSETS = "The plan only uses equity index, debt and gold funds, so nothing changes. A friend's win shows one result, and not how many people lost on the same bet.";

const chosen = (player: Player) => player.answers.map((a) => ({ about: QUESTIONS[a.topic].about, answer: optionsOf(a.topic)[a.option].label, meaning: optionsOf(a.topic)[a.option].reads }));
const CRASH = { sell: "sold everything", pause: "stopped investing for a year", hold: "changed nothing", buy: "bought more" };
const TIP = { big: "put three months of pay into it", small: "put half a month of pay into it", ignore: "ignored it" };
const BOOM = { all_in: "moved everything into equity", leave: "stopped rebalancing", rebalance: "kept to the plan" };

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
      when_equity_crashed: CRASH[d.crash ?? "hold"],
      when_a_friend_shared_a_hot_tip: TIP[d.tip ?? "ignore"],
      when_markets_boomed: BOOM[d.boom ?? "rebalance"],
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
    what_set_the_risk_level: { afford: "what the household can afford", did: "how they behaved", said: "what they said" }[a.binding],
  };
  if (input.step === "pushback") {
    const p = pushBack(player, input.ask);
    facts.they_now_say = PUSH_BACKS[input.ask];
    facts.what_the_rules_decided = p.rule;
    facts.mix_after = { equity_index: `${p.mix.equity}%`, debt: `${p.mix.debt}%`, gold: `${p.mix.gold}%` };
    Object.assign(facts, p.facts);
  }
  if (input.step === "reply") {
    facts.kinds_of_message = KINDS;
    facts.what_the_rules_decide = {
      ...Object.fromEntries((Object.keys(PUSH_BACKS) as PushBack[]).map((ask) => [ask, pushBack(player, ask).rule])),
      other_assets: OTHER_ASSETS,
      question: "The plan stays the same.",
    };
  }
  return facts;
}

/** The simple reader for typed push-backs, used when live AI is off. */
export function kindByKeywords(text: string): Kind | null {
  const tests: [Kind, RegExp][] = [
    ["distress", /suicid|kill myself|end (?:it all|my life)|want to die|marna chaht|jeena nahi/i],
    ["other_assets", /crypto|bitcoin|f&o|option trading|property|plot|single stock|hot tip/i],
    ["less_risk", /less risk|too risky|safer|\bsafe\b|scared|afraid|dar lag|kam risk|lose (?:my )?money/i],
    ["sooner", /sooner|earlier|faster goal|jaldi|(?:8|7|6|5) (?:years|saal)/i],
    ["ignore_game", /ignore|game (?:is|was|got)|trust my|just a game/i],
    ["all_equity", /more (?:risk|equity|shares|return)|100%|all equity|zyada/i],
  ];
  return tests.find(([, t]) => t.test(text))?.[0] ?? null;
}

/** Written by hand or built from the figures. The page labels this "Prewritten", never "AI". */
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
  if (input.step === "reply") {
    const kind = kindByKeywords(input.text);
    if (!kind) return { text: "I could not work out what you want to change. Typed replies need live AI, which is not available right now. The buttons below still work.", why: "No keyword matched." };
    const ask = asPushBack(kind);
    return { kind, text: ask ? pushBack(player, ask).rule : (FIXED_REPLIES[kind] ?? OTHER_ASSETS), why: "Matched by keywords, because live AI is not available." };
  }
  const lead = {
    afford: "The household's finances set the limit here, not your nerves.",
    did: "Your choices in the game were more careful than your answers, so the plan leans towards them.",
    said: "Your answers were more careful than your choices, so the plan does not push you further than you asked.",
  }[a.binding];
  const start = a.emergencyGap > 0 ? ` Start by saving ${rupees(a.emergencyGap)} more for emergencies.` : "";
  return { text: `${lead}${start} After that, long-term money goes ${a.mix.equity}% to an equity index, ${a.mix.debt}% to debt and ${a.mix.gold}% to gold.`, why: "Built from the scores and rules." };
}
