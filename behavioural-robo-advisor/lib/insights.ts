/** What the game noticed about one player. Code collects the evidence, the AI joins it up, and each insight shows what it is based on. */
import { CHAT, FALL, optionsOf, type Topic, TOPICS } from "./chat";
import { moneyOf, PART_NAME } from "./household";
import { targetsOf } from "./goals";
import { didIn, EVENTS } from "./life";
import { rupees, shortRupees } from "./money";
import { assess, oddsFor, oddsText, saidText } from "./profile";
import { type Part, PARTS, type Player } from "./types";

/** After the month, after the goals, and in the summary. Nothing about nerves is said before the games, because it could change how someone plays them. */
export type Moment = "month" | "goals" | "you";
export type Evidence = { id: string; text: string };
export type Insight = { title: string; text: string; based_on: string[] };
/** How many insights each moment shows. */
export const WANTED: Record<Moment, number> = { month: 1, goals: 1, you: 3 };

/** A typed answer only counts for what was understood from it, and the player has seen that line. */
export function chatLines(player: Player): { topic: Topic; answer: string; understood: string | null }[] {
  return TOPICS.flatMap((topic) => {
    const a = player.answers.find((x) => x.topic === topic);
    if (!a) return [];
    const option = a.option === null ? null : optionsOf(topic)[a.option];
    return [{ topic, answer: a.typed ?? option?.label ?? "", understood: a.heard ?? option?.reads ?? null }];
  });
}

/** How long the safety money takes at this pace. */
function pace(fullAfter: number | null): string {
  return fullAfter === null ? "At this pace it would take many years to fill" : `At this pace it is full in about ${fullAfter === 1 ? "1 month" : fullAfter <= 36 ? `${fullAfter} months` : `${Math.round(fullAfter / 12)} years`}`;
}

/** Everything an insight may use at this moment, in words the player can check. */
export function evidenceFor(player: Player, moment: Moment): Evidence[] {
  const a = assess(player);
  const m = moneyOf(player);
  const said = (topic: Topic) => {
    const line = chatLines(player).find((x) => x.topic === topic && x.understood);
    return line ? [{ id: topic, text: `You ${player.answers.find((x) => x.topic === topic)?.typed ? "wrote" : "picked"} “${line.answer}” when asked: ${CHAT[topic].ask}` }] : [];
  };
  const left = { id: "left_over", text: a.spare >= 0 ? `${rupees(a.spare)} is left over each month` : `Spending is ${rupees(-a.spare)} more than income each month` };
  const saved = { id: "savings", text: `${rupees(m.savings)} is saved, enough for ${a.afford.months.toFixed(1)} months of spending` };
  const safety = { id: "safety_money", text: `Safety money of ${a.safetyMonths} months is ${rupees(a.safetyTarget)}${a.safetyGap > 0 ? `, so ${rupees(a.safetyGap)} is still to be saved. ${pace(a.fullAfter)}` : ", and it is already saved"}` };
  const biggest = [...PARTS].filter((p): p is Part => p !== "emi").sort((x, y) => m.parts[y] - m.parts[x])[0];

  if (moment === "month") return [
    left, saved, safety,
    { id: "month", text: `${rupees(m.income)} comes in each month and ${rupees(a.spending)} is spent` },
    { id: "biggest", text: `${PART_NAME[biggest]} is the biggest part of the month, at ${rupees(m.parts[biggest])}` },
    { id: "fun", text: `${rupees(m.parts.fun)} a month goes on shopping and going out` },
    ...(m.parts.emi ? [{ id: "loan", text: `${rupees(m.parts.emi)} a month goes to loan EMIs` }] : []),
    ...(["work", "friday", "sale", "weekend", "phone", "bills"] as const).flatMap(said),
  ];
  const goals = a.goalPots.map((p, i) => ({ id: `goal_${i + 1}`, text: `${p.name}: ${shortRupees(targetsOf(p.goal!).middle)} needed in ${p.years} years, about ${rupees(Math.round(p.need / 100) * 100)} a month` }));
  const fit = goals.length ? [{ id: "all_goals", text: a.short > 0 ? `Your goals need about ${rupees(Math.round(a.needed / 100) * 100)} a month, which is ${rupees(Math.round(a.short / 100) * 100)} more than what is left over` : `Your goals need about ${rupees(Math.round(a.needed / 100) * 100)} a month, and what is left over covers that` }] : [{ id: "no_goal", text: `You have no set goal, and want your money to grow for ${a.pots[0].years} years` }];
  if (moment === "goals") return [left, saved, safety, ...goals, ...fit, ...(["home", "weekend", "bills"] as const).flatMap(said)];

  const d = a.did;
  const falls = d.fall.map((x) => ({ sell: "sold", hold: "held on", add: "added money" })[x]);
  const odds = oddsFor(player, a);
  return [
    { id: "own_words", text: `Before the games you said: “${saidText(player)}”` },
    ...(player.fall === null ? [] : [{ id: "fall_before_goal", text: `If money for a goal fell four months before you need it, you would: ${FALL[player.fall].toLowerCase()}` }]),
    ...(d.played ? [
      { id: "boxes", text: `You opened ${d.box} of 100 boxes before stopping. On average, stopping at 50 pays best` },
      { id: "watching", text: `You invested ${d.nerves.watching}% when you saw every result, and ${d.nerves.away}% when you saw every third` },
      { id: "fall_game", text: `In the falling market game you ${falls.length > 1 ? `${falls.slice(0, -1).join(", then ")}, then ${falls.at(-1)}` : `${falls[0]} at the first drop`}` },
    ] : []),
    ...EVENTS.flatMap(({ id }) => { const did = didIn(player.life, id); return did ? [{ id, text: `You ${did}` }] : []; }),
    ...goals.map((g, i) => ({ ...g, text: `${g.text}. The plan has a ${oddsText(odds.find((o) => o.pot.id === a.goalPots[i].id)!.chance)} chance of reaching it` })),
    ...fit, left, saved, safety,
    ...(["sale", "phone"] as const).flatMap(said),
  ];
}

const FITS = /\b(fits?|fitting|covers?|covered|comfortabl[ey]|enough|room|affordable|on track)\b/i;
const SHORT = /\b(not|cannot|never|only|short|shortfall|gap|less|more than|bigger|smaller|unless|until|if|one|first)\b|n[’']t\b/i;
/** Says no to an insight that claims the goals fit when this month's money falls short of them. */
export function wrongAboutGoals(player: Player, text: string): string | null {
  if (assess(player).short < 100) return null;
  const wrong = text.split(/(?<=[.!?])\s+/).some((sentence) => FITS.test(sentence) && !SHORT.test(sentence));
  return wrong ? "it said the goals fit, but the money left over each month falls short of what they need" : null;
}

/** Insights written by rules, for when live AI is off. They use the player's own evidence too. */
export function plainInsights(player: Player, moment: Moment): Insight[] {
  const a = assess(player);
  const m = moneyOf(player);
  if (moment === "month") {
    if (a.spare <= 0) return [{ title: "This month spends more than it earns", text: "A little trimmed from the biggest part of the month would help more than any investment.", based_on: ["left_over", "biggest"] }];
    if (a.safetyGap <= 0) return [{ title: "Your safety money is already there", text: `So the ${rupees(a.spare)} left over each month can go straight to your goals.`, based_on: ["savings", "safety_money", "left_over"] }];
    if (a.spare / m.income < 0.15) return [{ title: "One surprise could undo a good month", text: `With ${rupees(a.spare)} left over, safety money matters more than any investment right now.`, based_on: ["left_over", "safety_money"] }];
    return [{ title: "You have room to build a cushion", text: `${rupees(a.spare)} a month is left over. ${pace(a.fullAfter)}, even with some going to your goals.`, based_on: ["left_over", "safety_money"] }];
  }
  if (moment === "goals") {
    if (!a.goalPots.length) return [{ title: "No goal is needed to begin", text: "Safety money comes first, and the rest grows. A goal can join later without starting over.", based_on: ["no_goal", "safety_money"] }];
    const [near, far] = [a.goalPots[0], a.goalPots.at(-1)!];
    if (a.short < 100) return [{ title: a.goalPots.length > 1 ? "Your goals fit in your month" : "Your goal fits in your month", text: "The main job now is to keep saving when a surprise comes along.", based_on: ["all_goals", "left_over"] }];
    if (a.goalPots.length > 1 && Math.min(near.need, far.need) <= a.spare) return [{ title: "One goal fits today, but not all of them", text: `More time for “${far.need > near.need ? far.name : near.name}” would close the gap better than taking more risk.`, based_on: ["all_goals", "goal_1", "goal_2"] }];
    return [{ title: "Right now, this is bigger than your month", text: "More time or a smaller budget would help more than taking extra risk. Pay rises help too.", based_on: ["all_goals", "left_over"] }];
  }

  const d = a.did;
  const crash = player.life.crash;
  const soldGame = d.fall.includes("sell");
  const list: (Insight | false)[] = [
    crash ? (crash === "sell" || crash === "wait"
      ? { title: "A falling market pulls you out", text: `You ${didIn(player.life, "crash")}. Decide now what you'll do next time, and write it down.`, based_on: ["crash", "fall_game"] }
      : soldGame ? { title: "With a plan, you held on", text: `You sold in the game, but later you ${didIn(player.life, "crash")}. Having a plan may be what changed.`, based_on: ["crash", "fall_game"] }
      : { title: "You can sit through a fall", text: `You ${didIn(player.life, "crash")}. Real money feels heavier, so keep your safety money full.`, based_on: ["crash", "fall_game", "savings"] })
      : d.played && { title: soldGame ? "A falling market pulls you out" : "You can sit through a fall", text: soldGame ? "You sold in the game. Decide now what you'll do in a real fall, and write it down." : "You held on in the game. Real money feels heavier, so keep your safety money full.", based_on: ["fall_game", "own_words"] },
    d.played && d.nerves.away - d.nerves.watching >= 15 && { title: "Looking less may help you", text: `You invested ${d.nerves.away}% when you looked less often, and ${d.nerves.watching}% when you saw everything. A check every few months may be plenty.`, based_on: ["watching", "own_words"] },
    (player.life.overspend === "card" || player.life.medical === "loan") && { title: "Surprises push you to borrow", text: `You ${didIn(player.life, player.life.overspend === "card" ? "overspend" : "medical")}. That is the exact job of safety money.`, based_on: [player.life.overspend === "card" ? "overspend" : "medical", "safety_money"] },
    player.life.rally === "more" && { title: "Rising prices tempt you", text: "You moved more into shares after they jumped. Waiting a week before any such move can help.", based_on: ["rally", "own_words"] },
    player.life.bonus === "treat" && { title: "Extra money goes quickly", text: "You spent your bonus. Splitting the next one, half for you and half for later, keeps the fun in.", based_on: ["bonus", "left_over"] },
    player.life.medical === "safety" && { title: "You used safety money for its real job", text: "You paid the hospital bill from it and left your investments alone. Refill it first.", based_on: ["medical", "safety_money"] },
    d.played && { title: "Your boxes tell a story too", text: `You opened ${d.box} of 100. ${d.box < 50 ? "You stopped before the point that pays best on average, so feeling safe was worth something to you." : "You went to or past the point that pays best on average, so the chance of losing it all didn't stop you."}`, based_on: ["boxes", "own_words"] },
    { title: "Your month is the real engine", text: `What you save each month matters more than picking the perfect mix. Keep the ${rupees(Math.max(0, a.spare))} moving on payday.`, based_on: ["left_over", "savings"] },
  ];
  return list.filter((x) => x !== false).slice(0, WANTED.you);
}
