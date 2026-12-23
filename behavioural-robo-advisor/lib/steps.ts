/** What each AI step is told, and what is shown if the AI is unavailable. Shared by the page and the server. */
import { CHAT, DIAL, FALL, optionsOf, PROMPTS, SAY, type Topic, TOPICS, TRUST } from "./chat";
import { estimateGoal, GOALS } from "./goals";
import { chatLines } from "./insights";
import { allChoices, didIn, EVENTS } from "./life";
import { clamp, rupees, shortRupees } from "./money";
import { equityCap, mixFor, nextTo, type Year } from "./portfolio";
import { assess, level, oddsFor, oddsText, saidText, thisMonth } from "./profile";
import type { Figures } from "./spoken";
import { type EventId, type Goal, KINDS, type Kind, type Player } from "./types";

/** Questions a player can tap about their own plan. */
export const ABOUT = {
  mix: (player: Player) => `Why ${assess(player).mix.equity}% in shares?`,
  chance: () => "How can I improve my chances?",
  this_month: () => "What should I do this month?",
} as const;
export type About = keyof typeof ABOUT;
export type TextInput = { step: "portfolio"; player: Player } | { step: "answer"; player: Player; about: About };

/** Every question with choices also accepts typed words. Questions about amounts and dates are in `spoken.ts`. */
export type ReadTopic = Topic | "say" | "fall" | "crash" | "trust" | "dial" | "ask" | "prompt_0" | "prompt_1" | `life_${EventId}` | `size_${Kind}_${number}`;
export const READ_TOPICS = [...TOPICS, "say", "fall", "crash", "trust", "dial", "ask", "prompt_0", "prompt_1", ...EVENTS.map((e) => `life_${e.id}` as const), ...KINDS.flatMap((k) => GOALS[k].asks.map((_, i) => `size_${k}_${i}` as const))] as [ReadTopic, ...ReadTopic[]];
const HAPPENS: Record<EventId, string> = { bonus: "A bonus arrives. What would you like to do with it?", overspend: "You spent more than usual this month. How do you cover it?", rally: "Shares have jumped and yours gained. What now?", medical: "A hospital bill has to be paid this week. How?", crash: "Shares have fallen a lot, and yours with them. What now?" };
/** The moves in the falling market game, in the order of its buttons. */
export const CRASH_MOVES = [["sell", "Sell it all"], ["hold", "Leave it"], ["add", "Add more money"]] as const;
export type Heard = { option: number | null; heard: string; back: string };
export function askedAs(topic: ReadTopic): { ask: string; about: string; options: readonly string[] } {
  if (topic === "fall") return { ask: "Money for a goal falls by a fifth, four months before you need it. What would you do?", about: "how they react when a goal is at risk", options: FALL };
  if (topic === "prompt_0" || topic === "prompt_1") { const p = PROMPTS[topic === "prompt_0" ? 0 : 1]; return { ask: p.ask, about: "what they might want money for", options: p.options.map((o) => o.label) }; }
  if (topic === "say") return { ask: "When it comes to your money, what sounds most like you?", about: "how they feel about risk", options: SAY };
  if (topic === "crash") return { ask: "Your shares are falling. What do you do now?", about: "how they react to a fall", options: CRASH_MOVES.map((m) => m[1]) };
  if (topic === "trust") return { ask: "What you said about risk and how you played differ. Which feels more like you?", about: "which one to trust", options: TRUST.map((t) => t[1]) };
  if (topic === "dial") return { ask: "Want your portfolio calmer or bolder?", about: "the risk level they want", options: DIAL };
  if (topic === "ask") return { ask: "What would you like to know about your plan?", about: "which of these questions theirs is closest to", options: ["Why is this much in shares, or why this mix?", "How can I improve my chances of reaching my goals?", "What should I do this month?"] };
  if (topic.startsWith("life_")) { const id = topic.slice(5) as EventId; return { ask: HAPPENS[id], about: "what they do when life happens", options: allChoices(id).map((c) => c.label) }; }
  if (topic.startsWith("size_")) { const [, kind, i] = topic.split("_"); const q = GOALS[kind as Kind].asks[Number(i)]; return { ask: q.ask, about: `the size of a goal: ${GOALS[kind as Kind].name}. Pick the nearest size if theirs is not listed`, options: q.options }; }
  const chat = topic as Topic;
  return { ask: CHAT[chat].ask, about: CHAT[chat].about, options: optionsOf(chat).map((o) => o.label) };
}
/** With no AI to read it, a typed answer leads to no conclusion. */
export const unread: Heard = { option: null, heard: "We'll leave this one open, and it won't change your plan.", back: "Thanks for telling me." };

/** Someone who types the words on a button means that button. */
export function sameAsLabel(topic: ReadTopic, typed: string): number | null {
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9₹]+/g, " ").trim();
  const at = askedAs(topic).options.findIndex((label) => plain(label) === plain(typed));
  return at < 0 ? null : at;
}

/** What someone wants the money for, in their own words. Anything they did not say is null. */
export type Wish = { way: "known" | "rough" | "grow"; kind: Kind | null; name: string | null; low: number | null; high: number | null; share: number | null; years: number | null };
/** The goal as far as they described it. Code fills in the rest, and `costed` says if the cost came from them. */
export function goalFrom(player: Player, wish: Wish): { goal: Goal; costed: boolean } | null {
  if (wish.way !== "known" || !wish.kind) return null;
  const base = estimateGoal(player, wish.kind, [], wish.share ?? undefined, wish.name ?? undefined);
  const costed = wish.low !== null && wish.high !== null;
  return { goal: { ...base, ...(costed ? { low: wish.low!, high: wish.high! } : {}), years: wish.years ?? base.years }, costed };
}
/** Adds what someone said about a goal. An amount of their own is turned into a share of the cost. */
export function withFigures(goal: Goal, f: Figures): Goal {
  const [low, high] = [f.low ?? goal.low, f.high ?? goal.high];
  const share = f.part !== undefined ? clamp(Math.round((f.part / Math.max(1, (low + high) / 2)) * 100), 1, 100) : (f.share ?? goal.share);
  return { ...goal, low, high, share, years: f.years ?? goal.years };
}
/** Written by code, so the player confirms exactly what will be used. */
export function wishInWords(wish: Wish): string {
  if (wish.way === "grow") return "You want your money to grow, with no set goal.";
  if (wish.way === "rough" || !wish.kind) return "You have an idea, but it isn’t clear yet. We’ll ask two light questions.";
  const cost = wish.low === null || wish.high === null ? "" : `, ${wish.low === wish.high ? shortRupees(wish.low) : `${shortRupees(wish.low)} to ${shortRupees(wish.high)}`}`;
  return `${wish.name ?? GOALS[wish.kind].name}${cost}${wish.years ? `, in ${wish.years} ${wish.years === 1 ? "year" : "years"}` : ""}${wish.share ? `, you pay ${wish.share}%` : ""}.`;
}

/** Replies to the two light prompts: a choice, typed words, or nothing if skipped. */
export type Reply = { option: number | null; typed?: string };
export type Idea = { kind: Kind; name: string; why: string };
/** Suggestions picked by rules, from the choices tapped and who is at home. */
export function plainIdeas(player: Player, replies: readonly Reply[]): Idea[] {
  const tapped = replies.flatMap((r, i) => (r.option === null ? [] : (PROMPTS[i].options[r.option].kinds as readonly Kind[]).map((kind) => ({ kind, why: `You said: “${PROMPTS[i].options[r.option!].label}”.` }))));
  const chat = (topic: Topic) => player.answers.find((a) => a.topic === topic)?.option;
  const guesses: { kind: Kind; why: string }[] = [
    ...(chat("weekend") === 0 ? [{ kind: "trip" as const, why: "You like going somewhere new." }] : []),
    ...(chat("work") === 1 ? [{ kind: "business" as const, why: "You already run something of your own." }] : []),
    ...(chat("work") === 3 ? [{ kind: "studies" as const, why: "You may be planning your next step." }] : []),
    ...(chat("home") === 3 ? [{ kind: "child" as const, why: "You live with family." }] : []),
    ...(chat("home") === 1 ? [{ kind: "home" as const, why: "You share a flat today." }] : []),
    { kind: "trip", why: "A near goal makes saving easier to stick to." },
    { kind: "freedom", why: "Useful whatever you decide later." },
  ];
  const seen = new Set<Kind>();
  return [...tapped, ...guesses].filter((g) => !seen.has(g.kind) && seen.add(g.kind)).slice(0, 3).map((g) => ({ ...g, name: GOALS[g.kind].name }));
}
export const ideaFacts = (player: Player, replies: readonly Reply[]) => ({
  their_replies: replies.map((r, i) => ({ asked: PROMPTS[i].ask, answer: r.typed ?? (r.option === null ? "skipped" : PROMPTS[i].options[r.option].label), typed: r.typed !== undefined })),
  earlier_chat: chatLines(player).filter((l) => l.understood).map((l) => ({ asked: CHAT[l.topic].ask, understood: l.understood })),
  kinds: KINDS.filter((k) => k !== "other").map((kind) => ({ kind, means: `${GOALS[kind].name}: ${GOALS[kind].hint}` })),
});

const LIMIT = { afford: "what they can afford to lose", did: "how they behaved when money moved", said: "what they said about risk", own: "the level they chose themselves" };
const WHY = { afford: "what you can afford to lose sets the limit", did: "how you played when money moved sets the limit", said: "your own answers set the limit", own: "you chose this level yourself" };

/** Risk against return in words. */
export function portfolioText(player: Player): string {
  const a = assess(player);
  const { here, there, up } = nextTo(a.mix);
  const lost = (y: Year) => (y.bad > 0 ? `lose ${rupees(y.bad)}` : "break even");
  const capped = a.pots.every((p) => mixFor(a.final, p.years).equity >= equityCap(p.years));
  return `You're here because ${capped ? "your dates are close, so there is little time to recover from a fall" : WHY[a.binding]}. For every ₹1,00,000, a typical year might add ${rupees(here.typical)}, and a bad one might ${lost(here)}. ${up ? "One step up" : "One step down"}, that would be ${rupees(there.typical)} and ${there.bad > 0 ? `a ${rupees(there.bad)} loss` : "breaking even"}.`;
}

/** A goal below this chance needs more time, a smaller budget or a pay rise. */
const FAIR_CHANCE = 60;
/** The fewest extra years, up to ten, that give the hardest goal a fair chance. Safety money is filled first, so a goal can fall short even when the month seems to cover it. Null if none do. */
export function moreTime(player: Player): { name: string; years: number; chance: string } | null {
  const a = assess(player);
  const now = oddsFor(player, a);
  const chanceNow = (id: string) => now.find((o) => o.pot.id === id)!.chance;
  const target = a.goalPots.filter((p) => chanceNow(p.id) < FAIR_CHANCE).sort((x, y) => y.need - x.need)[0];
  if (!target) return null;
  const index = Number(target.id.slice(4));
  for (const extra of [1, 2, 3, 4, 5, 7, 10]) {
    if (target.years + extra > 30) return null;
    const later = { ...player, goals: player.goals.map((g, i) => (i === index ? { ...g, years: g.years + extra } : g)) };
    const chance = oddsFor(later).find((o) => o.pot.id === target.id)!.chance;
    if (chance >= FAIR_CHANCE) return { name: target.name, years: extra, chance: oddsText(chance) };
  }
  return null;
}

/** What the code knows about each question. The AI puts it in personal words, and it is shown as it is when live AI is off. */
export function workedOut(player: Player, about: About): string {
  const a = assess(player);
  if (about === "mix") {
    const soon = a.goalPots.filter((p) => p.years <= 3).map((p) => `“${p.name}”`);
    return `Mainly because ${WHY[a.binding]}. ${soon.length ? `Money for ${soon.join(" and ")} stays out of shares, because it's needed soon. ` : ""}Shares grow the most over many years, but they also fall the hardest.`;
  }
  if (about === "chance") {
    const more = moreTime(player);
    if (more) return `Give “${more.name}” ${more.years} more ${more.years === 1 ? "year" : "years"}, and its chance becomes ${more.chance} with what you save now. A smaller budget or a pay rise works too. More risk is not a safe shortcut.`;
    if (a.short >= 100) return `Your goals need about ${rupees(Math.round(a.needed / 100) * 100)} a month and ${rupees(Math.max(0, a.spare))} is left over, so more time alone won't close the gap. Start with a smaller budget for the biggest goal.`;
    if (oddsFor(player, a).some((o) => o.pot.goal && o.chance < FAIR_CHANCE)) return "Safety money is filled first, so your goals start slowly. A smaller budget or a pay rise would help more than extra risk.";
    return a.safetyGap > 0 ? "You save enough for your goals. Keep going when a surprise comes, and let the safety money take the hit." : "You already save enough. Raise the amount a little with each pay rise, and leave the money alone when markets fall.";
  }
  if (a.spare <= 0) return "Nothing is left over this month, so start with spending or the EMI. Your goals can wait until there is some room.";
  const lines = thisMonth(a).filter((l) => l.id !== "free");
  return `Of the ${rupees(a.spare)} left over, put ${lines.map((l) => `${rupees(l.amount)} into “${l.name}”`).join(", ").replace(/, ([^,]*“[^”]*”)$/, " and $1")}. Do it on payday, before it can be spent.`;
}

export function factsFor(input: TextInput): Record<string, unknown> {
  const { player } = input;
  const a = assess(player);
  const facts: Record<string, unknown> = {
    what_they_said: { risk_level: level(a.said), about_risk: saidText(player), ...(player.fall === null ? {} : { if_a_goal_fell_short: FALL[player.fall] }) },
    what_they_did: {
      risk_level: level(a.acted),
      boxes_opened_out_of_100: a.did.box,
      moves_as_shares_fell_in_the_game: a.did.fall.map((m) => ({ sell: "sold", hold: "held on", add: "added money" })[m]).join(", then "),
      ...(player.life.crash ? { later_when_shares_fell: didIn(player.life, "crash") } : {}),
    },
    what_they_can_afford: { risk_level: level(a.afford.score), left_over_each_month: rupees(a.spare), months_of_spending_saved: a.afford.months.toFixed(1), income_goes_up_and_down: a.afford.uneven, family_relies_on_them: a.afford.reliedOn },
    goals: a.goalPots.length ? oddsFor(player, a).filter((o) => o.pot.goal).map((o) => ({ name: o.pot.name, years: o.pot.years, needs_a_month: rupees(Math.round(o.pot.need / 100) * 100), chance_of_reaching_it: oddsText(o.chance) })) : `No set goal. They want money to grow for ${a.pots[0].years} years`,
    what_set_the_risk_level: LIMIT[a.binding],
    whole_mix: { shares: `${a.mix.equity}%`, deposits_and_bonds: `${a.mix.debt}%`, gold: `${a.mix.gold}%` },
  };
  if (input.step === "portfolio") {
    const { here, there, up } = nextTo(a.mix);
    const year = (y: Year) => ({ shares: `${y.mix.equity}%`, a_typical_year_adds: rupees(y.typical), a_bad_year_about_1_in_20: y.bad > 0 ? `loses ${rupees(y.bad)}` : "roughly breaks even" });
    facts.for_every_rupees_1_00_000_invested = { their_mix: year(here), [up ? "one_step_up" : "one_step_down"]: year(there) };
    facts.code_worked_out = portfolioText(player);
  } else {
    facts.they_ask = ABOUT[input.about](player);
    facts.code_worked_out = workedOut(player, input.about);
  }
  return facts;
}
/** Built from the figures. The page says it was worked out from the player's numbers, and never calls it AI. */
export const plainText = (input: TextInput) => (input.step === "portfolio" ? portfolioText(input.player) : workedOut(input.player, input.about));
