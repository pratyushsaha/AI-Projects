/**
 * The Rulebook: plain code, no AI. It checks the AI's proof, does the sums, and decides which startups may be compared.
 */
import { type Claim, CRITERIA, type Criterion, type Deal, type Mark, type Marks, type Reading, type SectorMap, type Stage } from "./types";

export const CRITERION: Record<Criterion, { name: string; short: string; asks: string }> = {
  problem: { name: "Problem", short: "problem", asks: "How real is it, and what does it cost the customer?" },
  team: { name: "Founding team", short: "team", asks: "Why are these the right people?" },
  pay: { name: "Willingness to pay", short: "willingness to pay", asks: "What do rivals and substitutes charge?" },
  moat: { name: "Switching costs and moat", short: "moat", asks: "Why would customers stay, and rivals fail?" },
  policy: { name: "Government stance", short: "government stance", asks: "Do rules and programmes help or slow it?" },
  risk: { name: "Low risk", short: "low risk", asks: "How little could stop it? A high score is good." },
  money: { name: "Financial performance", short: "financials", asks: "Growth, EBITDA and cash. Counts from Series A." },
};

/** An unknown counts as 2 of 5, so a deck gains nothing by leaving something out. */
export const UNKNOWN = 2;
/** A slide with less text than this is probably a picture, so its words can't be checked by code. */
const PICTURE_SLIDE = 25;

const tidy = (s: string) => s.normalize("NFKC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, "-").replace(/[\s\p{Co}]+/gu, "").toLowerCase();
/** Ignores spacing, because text pulled out of a PDF often gains or loses spaces. */
export const isQuoted = (quote: string, text: string) => tidy(quote).length > 0 && tidy(text).includes(tidy(quote));

/** Finds the slide a quote is on, trying the one the AI named first. Zero means it isn't in the deck. */
export function slideOf(quote: string, slide: number | null, slides: string[]): number {
  if (!tidy(quote)) return 0;
  const named = slide ? slides[slide - 1] : undefined;
  if (slide && named !== undefined && isQuoted(quote, named)) return slide;
  const found = slides.findIndex((s) => isQuoted(quote, s)) + 1;
  return found || (slide && named !== undefined && named.trim().length < PICTURE_SLIDE ? slide : 0);
}

/** Government stance rests on the industry research, and willingness to pay can rest on a rival. Everything else needs the deck's own words. */
export function checkMark(criterion: Criterion, mark: Mark | null, deal: Pick<Deal, "slides" | "comparable">, map: SectorMap | undefined, noteToAi: string | null): Mark | null {
  if (!mark || mark.score === null) return mark;
  const drop = (why: string): Mark => ({ score: null, why, slide: null, quote: "" });
  if (mark.score < 0 || mark.score > 5) return drop("The AI’s score was off the scale, so it was dropped.");
  if (mark.quote) {
    const slide = slideOf(mark.quote, mark.slide, deal.slides);
    if (!slide) return drop("The AI quoted words that aren’t in the deck, so this score was dropped.");
    if (noteToAi && (isQuoted(mark.quote, noteToAi) || isQuoted(noteToAi, mark.quote))) return drop("This rested on a note in the deck written for AI readers, so it was dropped.");
    return { ...mark, slide };
  }
  if (criterion === "policy" && map) return mark;
  if (criterion === "pay" && deal.comparable) return mark;
  return drop("The AI gave no proof, so this score was dropped.");
}

export const isGrowth = (stage: Stage | null) => stage === "Series A" || stage === "Series B or later";
export const counted = (stage: Stage | null): Criterion[] => CRITERIA.filter((c) => c !== "money" || isGrowth(stage));

/** "Other" is not one industry, so a startup there is mapped and scored on its own. */
export const mapKey = (r: Reading) => `${!r.sector || r.sector === "Other" ? (r.company ?? "Other") : r.sector} in ${r.country ?? "India"}`;
/** Same industry, country and rough stage. */
export const groupOf = (r: Reading) => `${mapKey(r)}, ${isGrowth(r.stage) ? "growth" : "early"}`;

export type Weights = Record<Criterion, number>;
/** A deal that has been read and scored, with its proof checked. */
export type Scored = { id: string; name: string; deal: Deal; reading: Reading; group: string; marks: Marks };

export function toScored(deals: Deal[], maps: Record<string, SectorMap>): Scored[] {
  return deals.flatMap((deal) => {
    const { reading, card } = deal;
    if (!reading || !card) return [];
    const before = checkedMarks(deal, maps);
    return [{ id: deal.id, name: nameOf(deal), deal, reading, group: groupOf(reading), marks: deal.outcome ? afterCall(deal, before) : before }];
  });
}
export const nameOf = (d: Deal) => d.reading?.company ?? d.file.replace(/\.pdf$/i, "");

export function checkedMarks(deal: Deal, maps: Record<string, SectorMap>): Marks {
  const { reading, card } = deal;
  return Object.fromEntries(CRITERIA.map((c) => [c, checkMark(c, card!.scores[c], deal, maps[mapKey(reading!)], reading!.note_to_ai)])) as Marks;
}

/** A new score after the call counts only if it quotes the transcript. The associate's own score for the team wins over the AI's. */
export function afterCall(deal: Deal, before: Marks): Marks {
  const marks = { ...before };
  for (const s of deal.review?.scores ?? []) if (s.score >= 0 && s.score <= 5 && isQuoted(s.quote, deal.transcript)) marks[s.criterion] = { score: s.score, why: s.why, slide: null, quote: s.quote };
  if (deal.ownTeamScore !== null) marks.team = { score: deal.ownTeamScore, why: "Your own score, after meeting them.", slide: null, quote: "" };
  return marks;
}

export const valueOf = (marks: Marks, c: Criterion) => marks[c]?.score ?? UNKNOWN;
/** Out of 5. Criteria that don't count at this stage are left out, and the rest share their weight. */
export function total(marks: Marks, stage: Stage | null, w: Weights) {
  const use = counted(stage);
  const sum = use.reduce((a, c) => a + w[c], 0);
  return sum === 0 ? 0 : use.reduce((a, c) => a + w[c] * valueOf(marks, c), 0) / sum;
}
export const scoreOf = (s: Scored, w: Weights) => total(s.marks, s.reading.stage, w);

export const peersOf = (s: Scored, all: Scored[]) => all.filter((p) => p.group === s.group && p.id !== s.id);
/** How far a startup is ahead of the average of its peers. */
export function lead(s: Scored, all: Scored[], w: Weights) {
  const peers = peersOf(s, all);
  return peers.length ? scoreOf(s, w) - peers.reduce((a, p) => a + scoreOf(p, w), 0) / peers.length : 0;
}
export const placeOf = (s: Scored, all: Scored[], w: Weights) => 1 + peersOf(s, all).filter((p) => scoreOf(p, w) > scoreOf(s, w) + 1e-9).length;

const EQUAL = Object.fromEntries(CRITERIA.map((c) => [c, 1])) as Weights;
/**
 * Three to meet first, leaving out anything already decided. The first two are furthest ahead of their own peers.
 * The third ignores what has been learned, so the tool can't slowly hide a kind of startup.
 */
export function topPicks(all: Scored[], w: Weights, decided: string[] = []): { deal: Scored; secondLook: boolean }[] {
  const open = all.filter((s) => !decided.includes(s.id));
  const by = (weights: Weights) => (a: Scored, b: Scored) => lead(b, all, weights) - lead(a, all, weights) || scoreOf(b, weights) - scoreOf(a, weights);
  const seen = new Set<string>();
  const picks = [...open].sort(by(w)).filter((s) => !seen.has(s.group) && seen.add(s.group)).slice(0, 2);
  const rest = open.filter((s) => !picks.includes(s)).sort(by(EQUAL));
  return [...picks.map((deal) => ({ deal, secondLook: false })), ...rest.slice(0, 1).map((deal) => ({ deal, secondLook: true }))];
}

export function moneyFacts(m: NonNullable<Reading["money"]>) {
  const percent = (n: number) => `${Math.round(n * 100)}%`.replace("-", "−");
  return {
    growth: m.revenue !== null && m.revenue_last_year ? percent(m.revenue / m.revenue_last_year - 1) : null,
    margin: m.ebitda !== null && m.revenue ? percent(m.ebitda / m.revenue) : null,
    monthsOfCash: m.ebitda !== null && m.cash !== null && m.ebitda < 0 ? Math.round((m.cash / -m.ebitda) * 12) : null,
  };
}

const short = (n: number) => (n >= 1e7 ? `${(n / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore` : n.toLocaleString("en-IN"));
/** The real answer when a slide's own two numbers don't multiply to the total it states. */
export function correctedSum(claim: Claim): string | null {
  if (!claim.sum || !claim.sum.stated) return null;
  const real = claim.sum.a * claim.sum.b;
  return Math.abs(real - claim.sum.stated) / claim.sum.stated > 0.05 ? short(real) : null;
}

export type CheckedClaim = Claim & { said: string | null; correct: string | null };
/** The claims as they stand now. A line the founder never said is dropped, and so is any verdict resting on it. */
export function claimsNow(deal: Deal, after: boolean): CheckedClaim[] {
  return (deal.reading?.claims ?? []).flatMap((c) => {
    const slide = slideOf(c.quote, c.slide, deal.slides);
    if (!slide) return [];
    const correct = correctedSum(c);
    const heard = after ? deal.review?.claims.find((r) => r.id === c.id && isQuoted(r.said, deal.transcript)) : undefined;
    return [{ ...c, slide, correct, status: heard?.status ?? (correct ? "overstated" : c.status), note: heard?.note ?? c.note, said: heard?.said ?? null }];
  });
}

export function askText(ask: Reading["ask"]) {
  if (!ask) return "Not stated";
  const n = ask.amount.toLocaleString("en-IN");
  return ask.unit === "INR crore" ? `₹${n} Cr` : ask.unit === "INR lakh" ? `₹${n} lakh` : ask.unit === "USD million" ? `$${n}M` : ask.quote;
}
