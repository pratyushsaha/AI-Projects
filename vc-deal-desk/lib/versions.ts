/** When a founder sends a newer deck. Plain code, no AI: it finds the older one, carries the work over and lists what changed. */
import { askText, isQuoted } from "./rules";
import type { Deal, Reading } from "./types";

const ENDINGS = /\b(private|pvt|limited|ltd|inc|llp|llc|technologies|labs)\b/g;
const plain = (name: string | null) => (name ?? "").normalize("NFKC").toLowerCase().replace(/[.,]/g, "").replace(ENDINGS, "").replace(/[^\p{L}\p{N}]/gu, "");
const domain = (email: string | null) => email?.split("@")[1]?.toLowerCase() ?? null;

/** Same name, and nothing that says it is a different company with that name. */
export function sameCompany(a: Reading, b: Reading): boolean {
  if (!plain(a.company) || plain(a.company) !== plain(b.company)) return false;
  const [x, y] = [domain(a.contact_email), domain(b.contact_email)];
  return x && y && x === y ? true : a.sector === b.sector;
}

/** The deck this one replaces, if there is one. */
export const olderDeck = (deal: Deal, deals: Deal[]) => (deal.reading && !deal.separate ? deals.find((o) => o.id !== deal.id && o.reading && o.step !== "failed" && o.added <= deal.added && !o.separate && sameCompany(o.reading, deal.reading!)) : undefined);

/** A pass or a wait was about the old deck, so a new one is looked at afresh. Anything still moving carries on. */
export function takeOver(deal: Deal, old: Deal, pick: boolean | undefined): { deal: Deal; keepChoice: boolean } {
  const previous = { ...old, previous: null };
  const settled = old.outcome === "wait" || old.outcome === "pass" || pick === false;
  if (settled) return { deal: { ...deal, previous, notes: old.notes }, keepChoice: false };
  const { invitedAt, callAt, ownQuestions, transcript, ownTeamScore, notes, outcome } = old;
  // Waiting is counted from the first deck. The call has to be checked again, because the claims may differ.
  return { deal: { ...deal, previous, added: old.added, invitedAt, callAt, ownQuestions, transcript, ownTeamScore, notes, outcome }, keepChoice: true };
}

export type Change = { what: string; before: string; after: string };
export type Changes = { facts: Change[]; gone: string[]; added: string[] };
/** Compares the two decks. A claim counts as gone or new only if its words really are missing from the other deck. */
export function changes(deal: Deal): Changes | null {
  const old = deal.previous;
  if (!old?.reading || !deal.reading) return null;
  const [a, b] = [old.reading, deal.reading];
  const money = (r: Reading, key: "revenue" | "ebitda" | "cash") => (r.money && r.money[key] !== null ? `${r.money[key]} ${r.money.unit}` : "Not stated");
  const rows: Change[] = [
    { what: "Raising", before: askText(a.ask), after: askText(b.ask) },
    { what: "Stage", before: a.stage ?? "Not stated", after: b.stage ?? "Not stated" },
    { what: "Sells to", before: a.sells_to ?? "Not stated", after: b.sells_to ?? "Not stated" },
    { what: "Revenue", before: money(a, "revenue"), after: money(b, "revenue") },
    { what: "EBITDA", before: money(a, "ebitda"), after: money(b, "ebitda") },
    { what: "Cash", before: money(a, "cash"), after: money(b, "cash") },
  ];
  const missing = (r: Reading, slides: string[]) => r.claims.map((c) => c.quote).filter((q) => q && !slides.some((s) => isQuoted(q, s)));
  // Without words on every slide, code can't tell what is missing.
  const readable = [...old.slides, ...deal.slides].every((s) => s.trim());
  return { facts: rows.filter((r) => r.before !== r.after), gone: readable ? missing(a, deal.slides) : [], added: readable ? missing(b, old.slides) : [] };
}
