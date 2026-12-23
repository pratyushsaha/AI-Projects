/** Typed answers that hold a figure, such as "dedh lakh" or "aadha main dunga, baaki papa". Code reads the plain ones at once, and the AI reads the rest. */
import { STAKE } from "./experiments";
import { PART_NAME } from "./household";
import { rupees } from "./money";
import { PARTS } from "./types";

const MOST = 10_00_00_000;
const money = (means: string, min = 0) => ({ min, max: MOST, means });
/** Every figure that can be read from words, with the limits it has to stay within. */
export const FIELDS = {
  income: money("rupees they earn or receive each month", 1_000),
  savings: money("rupees they have already saved or invested"),
  ...(Object.fromEntries(PARTS.map((p) => [p, money(`rupees a month on: ${PART_NAME[p]}`)])) as Record<(typeof PARTS)[number], ReturnType<typeof money>>),
  months: { min: 1, max: 24, means: "months of spending to keep as safety money" },
  low: money("lowest full cost of the goal today, in rupees", 1_000),
  high: money("highest full cost of the goal today, in rupees. The same as low if they gave one figure", 1_000),
  share: { min: 1, max: 100, means: "percent of the cost the player pays, not what others or a loan pay" },
  part: money("rupees of the cost the player pays, if they gave an amount and not a share", 1),
  years: { min: 1, max: 30, means: "whole years from today until they need the money" },
  monthly: money("rupees they are comfortable putting aside each month"),
  monthly_share: { min: 0, max: 100, means: "percent of what is left over each month, if they gave a share and not an amount" },
  boxes: { min: 0, max: 100, means: "how many of the 100 boxes to open" },
  stake: { min: 0, max: STAKE, means: `rupees to put in, out of ${STAKE}` },
  stake_share: { min: 0, max: 100, means: `percent of the ${STAKE} rupees to put in, if they gave a share and not an amount` },
} as const;
export type Field = keyof typeof FIELDS;
export type Figures = Partial<Record<Field, number>>;

const GOAL: readonly Field[] = ["low", "high", "share", "part", "years"];
export const FIGURES = {
  month: { ask: "What does your month look like: money in, spending and savings?", fields: ["income", "savings", ...PARTS] },
  safety: { ask: "How many months of spending would help you sleep well?", fields: ["months"] },
  cost: { ask: "What would the goal cost today?", fields: GOAL },
  share: { ask: "How much of the goal's cost would you pay yourself?", fields: GOAL },
  years: { ask: "By when do you need the money for this goal?", fields: GOAL },
  grow_years: { ask: "When might you need this money?", fields: ["years", "monthly", "monthly_share"] },
  grow_monthly: { ask: "How much feels comfortable each month?", fields: ["years", "monthly", "monthly_share"] },
  boxes: { ask: "How many of the 100 boxes would you open?", fields: ["boxes"] },
  stake: { ask: `You have ${rupees(STAKE)} for this turn. How much goes in?`, fields: ["stake", "stake_share"] },
} as const satisfies Record<string, { ask: string; fields: readonly Field[] }>;
export type FigureTopic = keyof typeof FIGURES;
export const FIGURE_TOPICS = Object.keys(FIGURES) as [FigureTopic, ...FigureTopic[]];

/** Keeps only figures that belong to the question and make sense. Null if none are left. */
export function sane(topic: FigureTopic, found: Partial<Record<Field, number | null>>): Figures | null {
  const kept: Figures = {};
  for (const field of FIGURES[topic].fields as readonly Field[]) {
    const n = found[field];
    if (typeof n === "number" && Number.isFinite(n) && Math.round(n) >= FIELDS[field].min && Math.round(n) <= FIELDS[field].max) kept[field] = Math.round(n);
  }
  if (kept.low !== undefined || kept.high !== undefined) {
    const ends = [kept.low ?? kept.high!, kept.high ?? kept.low!];
    [kept.low, kept.high] = [Math.min(...ends), Math.max(...ends)];
  }
  return Object.keys(kept).length ? kept : null;
}

const yearsIn = (n: number) => (n === 1 ? "in 1 year" : `in ${n} years`);
/** The figures in words. Code writes this line, so what the player confirms is exactly what is used. */
export function inWords(f: Figures): string {
  const cost = f.low === undefined ? null : f.low === f.high ? `a cost of ${rupees(f.low)}` : `a cost of ${rupees(f.low)} to ${rupees(f.high!)}`;
  const say: (string | null | undefined | false)[] = [
    f.income !== undefined && `${rupees(f.income)} coming in`,
    ...PARTS.map((p) => f[p] !== undefined && `${rupees(f[p])} for ${PART_NAME[p].charAt(0).toLowerCase()}${PART_NAME[p].slice(1)}`),
    f.savings !== undefined && `${rupees(f.savings)} saved`,
    f.months !== undefined && `${f.months} ${f.months === 1 ? "month" : "months"} of spending`,
    cost,
    f.part !== undefined ? `you pay ${rupees(f.part)} of it` : f.share !== undefined && (f.share === 100 ? "you pay all of it" : `you pay ${f.share}% of it`),
    f.years !== undefined && yearsIn(f.years),
    f.monthly !== undefined ? `${rupees(f.monthly)} a month` : f.monthly_share !== undefined && `${f.monthly_share}% of what is left each month`,
    f.boxes !== undefined && `${f.boxes} ${f.boxes === 1 ? "box" : "boxes"}`,
    f.stake !== undefined ? `${rupees(f.stake)} this turn` : f.stake_share !== undefined && `${rupees((STAKE * f.stake_share) / 100)} this turn`,
  ];
  const text = say.filter(Boolean).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const NUMBER: Record<string, number> = { zero: 0, ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, panch: 5, paanch: 5, five: 5, che: 6, chhe: 6, chah: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, dus: 10, ten: 10, barah: 12, twelve: 12, pandrah: 15, fifteen: 15, bees: 20, twenty: 20, pachees: 25, pachis: 25, tees: 30, thirty: 30, chalis: 40, forty: 40, pachas: 50, pachaas: 50, fifty: 50, sau: 100, hundred: 100, dedh: 1.5, dhai: 2.5, adhai: 2.5 };
const SIZE: Record<string, number> = { k: 1_000, hazar: 1_000, hazaar: 1_000, thousand: 1_000, l: 1_00_000, lac: 1_00_000, lakh: 1_00_000, lakhs: 1_00_000, cr: 1_00_00_000, crore: 1_00_00_000, crores: 1_00_00_000 };
/** Added to the number that follows: "sawa do" is 2.25. On their own before a size, "sawa lakh" is 1.25 lakh. */
const PART_OF: Record<string, number> = { sadhe: 0.5, saadhe: 0.5, sawa: 0.25, sava: 0.25, paune: -0.25 };
const MONTH = /^(mahina|mahine|maheene|month|months)$/;
const YEAR = /^(saal|sal|year|years|yr|yrs)$/;
const HALF = /^(aadha|adha|aadhi|adhi|aadhe|half)$/;
const ALL = /^(poora|pura|poori|puri|sab|saara|sara|all|full|everything)$/;
const PERCENT = /^(%|percent|pratishat|fisadi)$/;
/** Words that change nothing. Any other word sends the answer to the AI, because it could change the meaning: "25% papa denge". */
const FILLER = /^(rs|inr|rupees|rupee|rupaye|rupay|about|around|roughly|approx|almost|lagbhag|kareeb|karib|bas|sirf|only|main|dunga|dungi|doonga|doongi|box|boxes|dabbe|mein|me|in|of|it|ka|ke|ki|par|per|har|every|a)$/;

/** Writes "sadhe chaar lakh" as "4.5 lakh" and "dhai" as "2.5" before the AI reads an answer, because it often gets these words wrong. */
export function withDigits(typed: string): string {
  return typed
    .replace(/\b(sadhe|saadhe|sawa|sava|paune)\s+(\d+(?:\.\d+)?|[a-z]+)\b/gi, (all, part: string, next: string) => {
      const add = PART_OF[part.toLowerCase()];
      const word = next.toLowerCase();
      const n = /^\d/.test(next) ? Number(next) : Object.hasOwn(NUMBER, word) ? NUMBER[word] : null;
      if (n !== null) return String(n + add);
      return Object.hasOwn(SIZE, word) && Math.abs(add) === 0.25 ? `${1 + add} ${next}` : all;
    })
    .replace(/\b(dedh|dhai|adhai)\b/gi, (w) => String(NUMBER[w.toLowerCase()]));
}

/** Reads an answer only when every word in it is understood. Null means the AI should read it. */
export function plainFigures(topic: FigureTopic, typed: string, year = new Date().getFullYear()): Figures | null {
  if (topic === "month") return null;
  const words = typed.toLowerCase().replace(/(\d),(?=\d)/g, "$1").replace(/₹/g, " ").replace(/(\d)\s*[-–]\s*(?=\d)/g, "$1 se ").match(/\d+(?:\.\d+)?|%|[a-z]+|[^\s.,!]/g) ?? [];
  const found: { n: number; size: number }[] = [];
  let [half, all, percent, months, years, range] = [false, false, false, false, false, false];
  let add = 0;
  for (const w of words) {
    const last = found.at(-1);
    const n = /^\d/.test(w) ? Number(w) : Object.hasOwn(NUMBER, w) ? NUMBER[w] : null;
    if (n !== null) {
      // Two figures only make sense as a range.
      if (last && !range) return null;
      found.push({ n: n + add, size: 1 });
      add = 0;
    } else if (Object.hasOwn(PART_OF, w)) add = PART_OF[w];
    else if (Object.hasOwn(SIZE, w) && !last && Math.abs(add) === 0.25) { found.push({ n: 1 + add, size: SIZE[w] }); add = 0; }
    else if (Object.hasOwn(SIZE, w)) { if (!last || last.size > 1) return null; last.size = SIZE[w]; }
    else if (w === "se" || w === "to") range = true;
    else if (HALF.test(w)) half = true;
    else if (ALL.test(w)) all = true;
    else if (PERCENT.test(w)) percent = true;
    else if (MONTH.test(w)) months = true;
    else if (YEAR.test(w)) years = true;
    else if (!FILLER.test(w)) return null;
  }
  if (add || found.length > 2 || (range && found.length !== 2) || Number(half) + Number(all) + Number(found.length > 0) !== 1) return null;
  // "20 se 25 lakh" means lakhs on both sides.
  if (found.length === 2 && found[0].size === 1) found[0].size = found[1].size;
  const values = found.map((f) => f.n * f.size);
  const n = half ? 0.5 : values[0];
  if (values.length === 2 && topic !== "cost") return null;
  const rate = half ? 50 : all ? 100 : percent ? n : null;
  const time = months || years;
  if (time && (all || percent || (months && years))) return null;

  switch (topic) {
    case "cost": return rate !== null || time || values.some((v) => v < 1_000) ? null : sane(topic, { low: values[0], high: values.at(-1) });
    case "share": return time ? null : sane(topic, rate !== null ? { share: rate } : n >= 1_000 ? { part: n } : { share: n });
    case "safety": return all || percent || (half && !time) ? null : sane(topic, { months: years ? n * 12 : n });
    case "years": case "grow_years": return all || percent || (half && !time) ? null : sane(topic, { years: !time && n >= 2_000 ? n - year : months ? Math.max(1, n / 12) : n });
    case "grow_monthly": return years ? null : sane(topic, rate !== null ? { monthly_share: rate } : { monthly: n });
    case "boxes": return time ? null : sane(topic, { boxes: rate ?? n });
    case "stake": return time ? null : sane(topic, rate !== null ? { stake_share: rate } : { stake: n });
  }
}
