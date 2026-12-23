/** Turns someone's own words into choices the code already understands. The AI or the keyword reader proposes, and `settle` decides. */
import { duration, rupees, shortRupees } from "./money";
import { followUps, optionsOf, paysTopic, type Topic } from "./questions";
import type { Answer, Details } from "./types";

export type Which = "short" | "long";
export const MOST_WORDS = 240;
/** What a reader proposes. `null` means the person did not say. */
export type Proposal = {
  goal: number | null;
  guests: number | null;
  months_away: number | null;
  share_they_pay: number | null;
  cost_stated: number | null;
  clues: { topic: string; option: number }[];
};
export type Heard = { answers: Answer[]; details: Details["short"]; read: string[]; notes: string[] };

const nearest = (n: number, list: readonly number[]) => list.reduce((best, x, i) => (Math.abs(x - n) < Math.abs(list[best] - n) ? i : best), 0);
const whole = (n: number | null) => (n !== null && Number.isFinite(n) ? Math.round(n) : null);

/** The rules. Anything outside the game's limits is dropped or adjusted, and the visitor is told. Returns null if there is no goal. */
export function settle(which: Which, p: Proposal): Heard | null {
  const goalTopic: Topic = `${which}_goal`;
  if (p.goal === null || !optionsOf(goalTopic)[p.goal]) return null;
  const answers: Answer[] = [{ topic: goalTopic, option: p.goal }];
  const details: Details["short"] = {};
  const notes: string[] = [];
  const read = [optionsOf(goalTopic)[p.goal].reads!];
  const allowed = followUps(which, p.goal);
  const wedding = which === "short" && p.goal === 0;

  const guests = whole(p.guests);
  if (wedding && guests !== null) {
    if (guests >= 20 && guests <= 2_000) {
      details.guests = guests;
      answers.push({ topic: "wedding_guests", option: nearest(guests, [85, 200, 375, 600]) });
      read.push(`about ${guests.toLocaleString("en-IN")} guests`);
    } else notes.push("That guest count is outside what the game can price, so it will ask.");
  }
  const share = whole(p.share_they_pay);
  if (wedding && share !== null && share >= 5 && share <= 100) {
    details.share = share;
    answers.push({ topic: "wedding_share", option: nearest(share, [10, 25, 50, 100]) });
    read.push(`you pay ${share}%`);
  }
  for (const clue of p.clues) {
    const topic = allowed.find((t) => t === clue.topic);
    const option = topic && optionsOf(topic)[clue.option];
    if (!topic || !option || answers.some((a) => a.topic === topic)) continue;
    answers.push({ topic, option: clue.option });
    read.push(option.reads!);
  }
  // A stated price is cut down to the part they pay. If they did not say, the game asks.
  const paying = share !== null && share >= 5 && share <= 100 ? share / 100 : null;
  const asksWhoPays = paying === null && paysTopic(which, p.goal) !== undefined;
  const amount = whole(p.cost_stated === null ? null : p.cost_stated * (paying ?? 1));
  if (amount !== null) {
    if (amount >= 5_000 && amount <= 5_00_00_000) {
      details[asksWhoPays ? "price" : "budget"] = amount;
      read.push(`${asksWhoPays ? "it costs" : "you need"} ${amount >= 1_00_000 ? shortRupees(amount) : rupees(amount)}${asksWhoPays ? " in all" : ""}`);
    } else notes.push("That amount is outside what the game can plan for, so it will work one out.");
  }
  const months = whole(p.months_away);
  if (months !== null && which === "short") {
    details.months = Math.min(36, Math.max(6, months));
    read.push(`in ${duration(details.months)}`);
    if (months > 36) notes.push("Near goals here are at most 3 years away, so I used 3 years.");
    if (months < 6) notes.push("The game needs at least 6 months to save, so I used 6 months.");
  } else if (months !== null && Math.abs(months - 120) > 6) notes.push("Big goals in this game are always 10 years away, so I left out the date.");
  return { answers, details, read, notes };
}

const GOALS: Record<Which, RegExp[]> = {
  short: [/wedding|marriage|shaa?di|vivah/i, /bike|scooty|scooter|two.?wheeler|motorcycle|activa|splendor|bullet/i, /shop|dukaa?n|stall|kirana/i, /phone|fridge|washing|laptop|jewel|gold|car\b|gaa?di|tv\b/i],
  long: [/home|house|flat|ghar|makaa?n/i, /college|degree|education|padhai|engineer|doctor/i, /business|shops?|dukaa?n|karobaar|vehicle/i, /retire|freedom|quit|stop working|rest\b|araa?m/i],
};
const first = (text: string, pattern: RegExp) => {
  const found = text.replace(/(\d),(?=\d)/g, "$1").match(pattern);
  return found ? Number(found[1]) : null;
};

/** The simple reader, used when live AI is off. It spots words and numbers but does not understand who pays or what is meant. */
export function byKeywords(which: Which, text: string): Proposal {
  const goal = GOALS[which].findIndex((g) => g.test(text));
  const years = first(text, /(\d+(?:\.\d+)?)\s*(?:years?|yrs?|saal)/i);
  const amount = text.replace(/(\d),(?=\d)/g, "$1").match(/(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|hazaa?r|thousand|k)\b/i);
  const unit = { l: 1_00_000, c: 1_00_00_000, h: 1_000, t: 1_000, k: 1_000 }[amount?.[2][0].toLowerCase() ?? ""];
  return {
    goal: goal === -1 ? null : goal,
    guests: first(text, /(\d+)\s*(?:people|guests|persons|log\b|mehmaa?n)/i),
    months_away: first(text, /(\d+)\s*(?:months?|mahine)/i) ?? (years !== null ? years * 12 : /next year|agle saal/i.test(text) ? 12 : null),
    share_they_pay: first(text, /(\d+)\s*(?:%|percent)/i) ?? (/\bhalf\b|aadh[ai]/i.test(text) ? 50 : null),
    cost_stated: amount && unit ? Number(amount[1]) * unit : null,
    clues: [],
  };
}
