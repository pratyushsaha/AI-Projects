/** Marks how well a reader turned messages into fields. Used for both the keyword reader and the AI. */
import type { Proposal, Which } from "./listen";
import file from "../data/messages.json";

export type Message = { which: Which; text: string; goal: number | null; guests?: number; months?: number; share?: number; cost?: number };
export const messages = file.messages as Message[];
export const today = new Date(file.today);

/** Returns the fields it got wrong. Dates may be a month out, because "next year" is not exact. */
export function wrongFields(m: Message, p: Proposal): string[] {
  if (m.goal === null) return p.goal === null ? [] : ["goal"];
  const same = (want: number | undefined, got: number | null, slack = 0) => (want === undefined ? got === null : got !== null && Math.abs(got - want) <= slack);
  const checks = { goal: p.goal === m.goal, guests: same(m.guests, p.guests), months: same(m.months, p.months_away, 1), share: same(m.share, p.share_they_pay), cost: same(m.cost, p.cost_stated) };
  return Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
}
