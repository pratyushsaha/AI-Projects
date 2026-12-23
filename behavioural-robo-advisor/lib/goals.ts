/** What goals cost today, from published prices, and what the player's part of them will need. */
import { CITIES, cityOf, moneyOf, spendingOf } from "./household";
import { roundTo } from "./money";
import type { Goal, Kind, Player } from "./types";

type Range = readonly [low: number, high: number];
const LAKH = 1_00_000;
type City = (typeof CITIES)[number];
type Info = {
  name: string; hint: string; years: number; rise: number; source: { text: string; url: string | null };
  /** Shares to offer, in percent, and the question that goes with them. */
  shares: readonly number[]; shareAsk: string;
  asks: readonly { ask: string; options: readonly string[] }[];
  cost: (picks: readonly (number | undefined)[], city: City, spending: number) => Range;
};
const TIER = { metro: 0, mid: 1, small: 2 } as const;
/** Prices rise while you save. College costs rise faster. */
const RISE = 0.05;
const COLLEGE_RISE = 0.08;
const ours = (text: string) => ({ text, url: null });
const PART = "How much of it would you pay for?";

export const GOALS: Record<Kind, Info> = {
  wedding: {
    name: "Family wedding", hint: "Yours, or someone close", years: 3, rise: RISE, shares: [100, 50, 25, 10], shareAsk: PART,
    source: { text: "Set so that a 300-guest wedding in a big city sits near the ₹40.9 lakh average in WedMeGood's 2026 report. City and venue differences are our assumptions.", url: "https://www.wedmegood.com/blog/wedmegood-annual-wedding-industry-report-2026-2027/" },
    asks: [{ ask: "Roughly how many guests?", options: ["Under 100", "About 200", "About 300", "500 or more"] }, { ask: "What kind of venue do you have in mind?", options: ["A community hall", "A lawn or banquet hall", "A hotel"] }],
    cost: ([guests = 1, venue = 1], city) => {
      const people = ([[60, 100], [160, 240], [260, 340], [500, 650]] as const)[guests];
      const plate = ([[700, 1_000], [1_500, 2_200], [2_500, 4_000]] as const)[venue];
      const by = [1, 0.75, 0.5][TIER[city.tier]];
      // Food at each function is about 42% of the bill. Clothes, photos and gifts are a base that does not depend on guests.
      return [((people[0] * plate[0] * (venue + 1)) / 0.42 + 4 * LAKH) * by, ((people[1] * plate[1] * (venue + 1)) / 0.42 + 6 * LAKH) * by];
    },
  },
  vehicle: {
    name: "Bike or car", hint: "New wheels", years: 2, rise: RISE, shares: [100, 50, 25], shareAsk: "How much would you pay from savings, and not a loan?",
    source: { text: "On-road prices in big cities, 2026: BikeDekho for bikes, CarDekho and 91Wheels for cars.", url: "https://www.bikedekho.com/news/royal-enfield-classic-350-onroad-prices-for-september-2026-20325" },
    asks: [{ ask: "What do you have your eye on?", options: ["A scooter or a 100cc bike", "A 350cc bike", "A hatchback", "An SUV"] }],
    cost: ([kind = 2]) => ([[0.9 * LAKH, 1.1 * LAKH], [2.5 * LAKH, 2.8 * LAKH], [6.9 * LAKH, 10.4 * LAKH], [12.9 * LAKH, 24.3 * LAKH]] as const)[kind],
  },
  trip: {
    name: "A big trip", hint: "Somewhere you keep talking about", years: 1, rise: RISE, shares: [100, 50], shareAsk: PART,
    source: { text: "Per-person costs from Zurich Kotak for Thailand and Pickyourtrail for Europe, 2026. Trips within India are our assumption.", url: "https://pickyourtrail.com/blog/europe-trip-cost-from-india" },
    asks: [{ ask: "Where are you dreaming of?", options: ["Somewhere in India", "Thailand, Bali or nearby", "Europe or further"] }, { ask: "Who's coming along?", options: ["Just me", "Two of us", "The whole family"] }],
    cost: ([where = 1, who = 1]) => { const each = ([[15_000, 40_000], [40_000, 1_15_000], [1.5 * LAKH, 3 * LAKH]] as const)[where]; const n = [1, 2, 4][who]; return [each[0] * n, each[1] * n]; },
  },
  studies: {
    name: "Further studies", hint: "For you", years: 2, rise: COLLEGE_RISE, shares: [100, 50, 25], shareAsk: "How much would you pay from savings, and not a loan?",
    source: { text: "Two-year IIM fees from Careers360, and the total cost of a US master's from LeapScholar, 2026. Short courses are our assumption.", url: "https://leapscholar.com/blog/ms-in-us-cost/" },
    asks: [{ ask: "What would you like to study?", options: ["A short course", "An MBA in India", "A master's abroad"] }],
    cost: ([kind = 1]) => ([[0.5 * LAKH, 2 * LAKH], [17 * LAKH, 27.5 * LAKH], [57 * LAKH, 117 * LAKH]] as const)[kind],
  },
  business: {
    name: "My own business", hint: "Start or grow one", years: 4, rise: RISE, shares: [100, 50, 25], shareAsk: "How much would you put in yourself?",
    source: { text: "Shop costs from Accountune and café costs from Petpooja, 2026. A home or online business is our assumption.", url: "https://blog.petpooja.com/growth-scaling/cost-opening-cafe-india-complete-breakdown/" },
    asks: [{ ask: "What kind of business?", options: ["From home, or online", "A small shop", "A bigger shop", "A café or restaurant"] }],
    cost: ([kind = 1], city) => (kind === 3 ? ([[35 * LAKH, 75 * LAKH], [12 * LAKH, 25 * LAKH], [8 * LAKH, 18 * LAKH]] as const)[TIER[city.tier]] : ([[1 * LAKH, 3 * LAKH], [3 * LAKH, 6 * LAKH], [6 * LAKH, 15 * LAKH]] as const)[kind]),
  },
  home: {
    name: "A home of my own", hint: "Buy or build", years: 8, rise: RISE, shares: [20, 40, 100], shareAsk: "How much would you pay yourself, with the rest on a home loan?",
    source: { text: "Average price per square foot in each big city from The Realty Today, Q3 2026, plus about 7% for registration. Building costs are our assumption.", url: "https://therealtytoday.com/news/news/bengaluru-housing-prices-rise-145-in-q3-highest-among-six-cities" },
    asks: [{ ask: "What do you have in mind?", options: ["A 2-bedroom flat", "A 3-bedroom flat", "Building on land we have"] }],
    cost: ([kind = 0], city) => { const feet = [1_000, 1_500][kind]; return kind === 2 ? [22 * LAKH, 36 * LAKH] : [city.home[0] * feet * 0.9 * 1.07, city.home[1] * feet * 1.1 * 1.07]; },
  },
  child: {
    name: "My child's education", hint: "College, later on", years: 12, rise: COLLEGE_RISE, shares: [100, 50, 25], shareAsk: "How much would you like to save for, and not borrow?",
    source: { text: "Four-year engineering costs with hostel from CollegeAndFees, 2026, and a US master's from LeapScholar.", url: "https://collegeandfees.com/blog/engineering-fees-india-cheapest-vs-most-expensive-2026" },
    asks: [{ ask: "What would you like to be ready for?", options: ["A state government college", "An IIT or NIT", "A good private college", "Studying abroad"] }],
    cost: ([kind = 2]) => ([[4 * LAKH, 10 * LAKH], [9 * LAKH, 16 * LAKH], [20 * LAKH, 30 * LAKH], [57 * LAKH, 117 * LAKH]] as const)[kind],
  },
  freedom: {
    name: "Freedom to stop working", hint: "Or work only when I like", years: 15, rise: RISE, shares: [100, 50], shareAsk: "How much of it should this plan cover?",
    source: ours("Your own monthly spending, multiplied by how long it should last."),
    asks: [{ ask: "How would you like to live then?", options: ["More simply than now", "Much like today", "Better than today"] }, { ask: "How long should the money last?", options: ["5 years", "10 years", "The rest of my life"] }],
    cost: ([life = 1, long = 1], _, spending) => { const need = spending * 12 * [0.8, 1, 1.35][life] * [5, 10, 25][long]; return [need * 0.9, need * 1.1]; },
  },
  other: {
    name: "Something else", hint: "Type your own", years: 3, rise: RISE, shares: [100, 50, 25], shareAsk: PART,
    source: ours("A rough size, picked by you."),
    asks: [{ ask: "Roughly how big is it?", options: ["Under ₹50,000", "₹50,000 to ₹2 lakh", "₹2 to 10 lakh", "₹10 to 50 lakh"] }],
    cost: ([size = 1]) => ([[20_000, 50_000], [50_000, 2 * LAKH], [2 * LAKH, 10 * LAKH], [10 * LAKH, 50 * LAKH]] as const)[size],
  },
};

const neat = (n: number) => roundTo(n, n >= 10 * LAKH ? LAKH : n >= 2 * LAKH ? 10_000 : n >= 20_000 ? 5_000 : 1_000);
/** A starting goal, with the cost worked out from the answers so far. */
export function estimateGoal(player: Player, kind: Kind, picks: readonly (number | undefined)[] = [], share?: number, name?: string): Goal {
  const info = GOALS[kind];
  const [low, high] = info.cost(picks, cityOf(player.answers), spendingOf(moneyOf(player)));
  return { kind, name: name ?? info.name, low: neat(low), high: neat(high), share: share ?? info.shares[0], years: info.years };
}

/** What has to be saved by the goal date for the middle, the low end and the high end. */
export function targetsOf(goal: Goal) {
  const grown = (n: number) => ((n * goal.share) / 100) * (1 + GOALS[goal.kind].rise) ** goal.years;
  return { today: (((goal.low + goal.high) / 2) * goal.share) / 100, low: grown(goal.low), high: grown(goal.high), middle: grown((goal.low + goal.high) / 2) };
}
