/** Where each deal stands and what is due today. Plain code, no AI: it reads the clock and what the associate has done so far. */
import type { Deal } from "./types";

export const DAY = 86_400_000;
/** After this many days, a deck nobody looked at is brought up, and an invite with no call booked needs a nudge. */
export const PATIENCE = 3;
/** A call counts as over this long after it starts. */
const CALL = 30 * 60_000;

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Counted in calendar days, so a deck from last night has waited a day this morning. */
export const daysSince = (then: number, now: number) => Math.max(0, Math.round((midnight(now) - midnight(then)) / DAY));
export const inDays = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
const callTime = (d: Deal) => (d.callAt ? new Date(d.callAt).getTime() : Number.NaN);
export const clock = (at: number) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export type Stand = "ahead" | "wait" | "pass" | "decide" | "write_up" | "booked" | "follow_up" | "invited" | "review";
/** The furthest thing that has happened to a deal, and whether time has moved it on since. */
export function standing(d: Deal, pick: boolean | undefined, now: number): Stand {
  if (d.outcome) return d.outcome;
  if (pick === false) return "pass";
  if (d.review) return "decide";
  const call = callTime(d);
  if (!Number.isNaN(call)) return now >= call + CALL ? "write_up" : "booked";
  if (pick) return d.invitedAt !== null && daysSince(d.invitedAt, now) >= PATIENCE ? "follow_up" : "invited";
  return "review";
}

export function statusText(d: Deal, pick: boolean | undefined, now: number): string {
  switch (standing(d, pick, now)) {
    case "ahead":
      return "Moving ahead";
    case "wait":
      return "Waiting";
    case "pass":
      return "Passed";
    case "decide":
      return "Decision due";
    case "write_up":
      return d.transcript.trim() ? "Call done, check transcript" : "Call done, add transcript";
    case "booked":
      return `Call ${new Date(d.callAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
    case "follow_up":
      return "Follow up";
    case "invited":
      return "Invited";
    case "review": {
      const days = daysSince(d.added, now);
      return days ? `To review, ${inDays(days)}` : "To review";
    }
  }
}

type Picks = (id: string) => boolean | undefined;
/** Decks read and scored that nobody has acted on, oldest first. */
export const unreviewed = (deals: Deal[], pick: Picks, now: number) => deals.filter((d) => d.step === "ready" && standing(d, pick(d.id), now) === "review").sort((a, b) => a.added - b.added);

/** The oldest deck past its patience that isn't already suggested, so a middling score can't bury it. */
export const longestWaiting = (deals: Deal[], pick: Picks, suggested: string[], now: number) => unreviewed(deals, pick, now).find((d) => daysSince(d.added, now) >= PATIENCE && !suggested.includes(d.id)) ?? null;

export type Due = { deal: Deal; kind: "booked" | "write_up" | "decide" | "follow_up" };
const ORDER = ["booked", "write_up", "decide", "follow_up"] as const;
/** What needs doing today: calls by time, then calls to write up, decisions, and invites with no call booked. */
export function dueToday(deals: Deal[], pick: Picks, now: number): Due[] {
  const today = new Date(now).toDateString();
  return deals
    .flatMap((deal): Due[] => {
      const kind = standing(deal, pick(deal.id), now);
      if (kind === "booked") return new Date(callTime(deal)).toDateString() === today ? [{ deal, kind }] : [];
      return kind === "write_up" || kind === "decide" || kind === "follow_up" ? [{ deal, kind }] : [];
    })
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (callTime(a.deal) || a.deal.invitedAt || 0) - (callTime(b.deal) || b.deal.invitedAt || 0));
}
