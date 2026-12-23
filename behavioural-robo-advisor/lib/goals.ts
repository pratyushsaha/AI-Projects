/** Turns the goal scenes into a cost range that narrows with every answer. */
import { roundTo } from "./money";
import { followUps, optionsOf, paysTopic, type Topic } from "./questions";
import type { Details, Player } from "./types";

type Range = [low: number, high: number];
export const LAKH = 1_00_000;
/** Where each set of figures comes from. Shown on the page beside the estimate. */
export const SOURCES = {
  wedding: { text: "Plate prices and city budgets from HisabhKaro; food at about 42% of the budget from The Curated Knot. 2026.", url: "https://hisabhkaro.com/learn/marriage-planning-india/" },
  bike: { text: "Showroom prices after the 2025 GST cut from ACKO Drive, and the 125cc price from BikeCostCalculator. Road tax and insurance add about 20%.", url: "https://ackodrive.com/news/gst-reduction-from-28-to-18-on-sub-350-cc-bikes-how-it-impacts-honda-activa-hero-splendor-and-royal-enfield-classic-350-prices/" },
  shop: { text: "Cost of starting a kirana shop by size, from Accountune, 2026. The cart is our assumption.", url: "https://accountune.com/how-to-start-a-kirana-store-in-india" },
  home: { text: "Median 2-bedroom prices in 40 cities from Calculatorist, July 2026. Building and repair costs are our assumptions.", url: "https://calculatorist.com/house-affordability/" },
  college: { text: "Four-year engineering costs from CollegeAndFees, 2026.", url: "https://collegeandfees.com/blog/real-cost-of-engineering-in-india" },
  business: { text: "Shop costs from Accountune, 2026. Vehicle prices are our assumption.", url: "https://accountune.com/how-to-start-a-kirana-store-in-india" },
  freedom: { text: "Your simulated monthly spending, multiplied by how long it should last.", url: null },
  other: { text: "Typical prices, set by us. Use the slider to correct them.", url: null },
} as const;

const PLACE = { wedding: [1.6, 1, 0.5], home: [[75 * LAKH, 130 * LAKH], [45 * LAKH, 60 * LAKH], [25 * LAKH, 40 * LAKH]] as Range[] };
/** Prices rise while you save. College costs rise faster. */
const PRICE_RISE = 0.05;
const COLLEGE_RISE = 0.08;

/** The part a visitor pays, for each answer about who pays. A home also needs about 7% for stamp duty and registration, which a bank does not lend. */
const PART: Partial<Record<Topic, readonly number[]>> = { wedding_share: [0.1, 0.25, 0.5, 1], shop_money: [1, 0.5, 0.25], home_money: [0.27, 0.57, 1.07], college_money: [1, 0.5, 0.35], business_money: [1, 0.5, 0.3] };

type Pick = (topic: Topic) => number;
type Goal = { name: string; title: string; months: number; rise: number; source: keyof typeof SOURCES; cost: (pick: Pick, place: number, spending: number, said: Details["short"]) => Range };
const scale = ([low, high]: Range, by: number): Range => [low * by, high * by];

const SHORT: Goal[] = [
  {
    name: "Family wedding", title: "your part of the wedding", months: 36, rise: PRICE_RISE, source: "wedding",
    cost: (pick, place, _, said) => {
      // A number someone gave themselves is a tighter range than a scene.
      const guests: Range = said.guests ? [said.guests * 0.9, said.guests * 1.1] : ([[50, 120], [150, 250], [300, 450], [500, 700]] as Range[])[pick("wedding_guests")];
      const style = pick("wedding_evening");
      const plate = ([[400, 600], [700, 1_200], [1_500, 2_500]] as Range[])[style];
      // Food for every function is about 42% of the bill. Clothes, photos and gifts add a base that does not depend on guests.
      const total = (i: 0 | 1) => ((guests[i] * plate[i] * (style + 1)) / 0.425 + [1.5, 2.5][i] * LAKH) * PLACE.wedding[place];
      return scale([total(0), total(1)], said.share ? said.share / 100 : PART.wedding_share![pick("wedding_share")]);
    },
  },
  {
    name: "Two-wheeler", title: "the two-wheeler", months: 24, rise: PRICE_RISE, source: "bike",
    cost: (pick) => scale([0.95, 1.1], [71_483, 72_940, 92_529, 1_77_527][pick("bike_use")] * 1.2 * [1, 0.25, 0.55][pick("bike_deal")]),
  },
  {
    name: "Own shop", title: "your shop", months: 36, rise: PRICE_RISE, source: "shop",
    cost: (pick) => scale(([[0.5 * LAKH, 1 * LAKH], [3 * LAKH, 6 * LAKH], [6 * LAKH, 15 * LAKH]] as Range[])[pick("shop_size")], PART.shop_money![pick("shop_money")]),
  },
  {
    name: "Big purchase", title: "it", months: 24, rise: PRICE_RISE, source: "other",
    cost: (pick) => ([[15_000, 30_000], [40_000, 70_000], [1 * LAKH, 2 * LAKH], [2.5 * LAKH, 5 * LAKH]] as Range[])[pick("other_size")],
  },
];
const LONG: Goal[] = [
  {
    name: "Own home", title: "your part of the home", months: 120, rise: PRICE_RISE, source: "home",
    cost: (pick, place) => {
      const kind = pick("home_kind");
      const price = kind === 0 ? PLACE.home[place] : scale(kind === 1 ? [15 * LAKH, 25 * LAKH] : [3 * LAKH, 8 * LAKH], [1.3, 1, 0.85][place]);
      // Banks lend at most 75% to 90% of the price, and not the stamp duty and registration, taken here as 7%.
      return scale(price, [0.2, 0.5, 1][pick("home_money")] + (kind === 0 ? 0.07 : 0));
    },
  },
  {
    name: "Child's college", title: "your part of the college cost", months: 120, rise: COLLEGE_RISE, source: "college",
    cost: (pick) => scale(([[3 * LAKH, 8 * LAKH], [9 * LAKH, 18 * LAKH], [11 * LAKH, 26 * LAKH]] as Range[])[pick("college_kind")], PART.college_money![pick("college_money")]),
  },
  {
    name: "Bigger business", title: "your part of the business", months: 120, rise: PRICE_RISE, source: "business",
    cost: (pick) => scale(([[6 * LAKH, 15 * LAKH], [12 * LAKH, 28 * LAKH], [8 * LAKH, 16 * LAKH]] as Range[])[pick("business_size")], PART.business_money![pick("business_money")]),
  },
  {
    name: "Work by choice", title: "your freedom fund", months: 120, rise: PRICE_RISE, source: "freedom",
    cost: (pick, _, spending) => scale([0.9, 1.1], spending * [0.8, 1, 1.35][pick("freedom_life")] * [24, 60, 300][pick("freedom_years")]),
  },
];

export type Estimate = {
  name: string; title: string; months: number; source: keyof typeof SOURCES;
  /** Today's prices. */
  low: number; high: number; today: number;
  /** Price on the goal date. */
  target: number;
};

/** The cost given the answers so far. Questions not yet answered are tried every way, so the range is honest about what is still unknown. */
export function estimate(which: "short" | "long", answers: Player["answers"], nudge: number, spending: number, details?: Details): Estimate {
  const answered = (topic: Topic) => answers.find((a) => a.topic === topic)?.option;
  const choice = answered(which === "short" ? "short_goal" : "long_goal") ?? 0;
  const goal = (which === "short" ? SHORT : LONG)[choice];
  const said: Details["short"] = details?.[which] ?? {};
  let tries: Partial<Record<Topic, number>>[] = [{}];
  for (const topic of followUps(which, choice)) {
    const known = answered(topic);
    const options = known === undefined ? optionsOf(topic).map((_, i) => i) : [known];
    tries = tries.flatMap((t) => options.map((option) => ({ ...t, [topic]: option })));
  }
  let costs = tries.map((t) => goal.cost((topic) => t[topic]!, answered("place") ?? 1, spending, said));
  // With a stated price, only the share they pay is left to ask about.
  const pays = paysTopic(which, choice);
  const shares = said.price && pays ? tries.map((t) => PART[pays]![t[pays]!]) : [];
  if (said.price) costs = shares.map((s) => [said.price! * s * 0.95, said.price! * s * 1.05]);
  const low = said.budget ? said.budget * 0.95 : Math.min(...costs.map((c) => c[0]));
  const high = said.budget ? said.budget * 1.05 : Math.max(...costs.map((c) => c[1]));
  const months = said.months ?? goal.months;
  const neat = (n: number) => roundTo(n, n >= 10 * LAKH ? 50_000 : n >= 2 * LAKH ? 10_000 : n >= 20_000 ? 1_000 : 500);
  // The middle of a wide range is its geometric mean: halfway between 1 lakh and 1 crore is 10 lakh, not 50.
  const today = neat((said.budget ?? Math.sqrt(low * high)) * 1.2 ** nudge);
  return { name: goal.name, title: goal.title, months, source: goal.source, low: neat(low), high: neat(high), today, target: neat(today * (1 + goal.rise) ** (months / 12)) };
}
