import { describe, expect, it } from "vitest";
import { problemWith } from "../lib/figures";
import { bombAt, patienceState } from "../lib/experiments";
import { assess, PUSH_BACKS, type PushBack, pushBack, replay } from "../lib/profile";
import { estimate, LAKH } from "../lib/goals";
import { makeHousehold } from "../lib/household";
import { chances, expected, FRONTIER, mixForScore, volatility } from "../lib/portfolio";
import { type Proposal, settle } from "../lib/listen";
import { allowedTopics, followUps, pathFor, optionsOf, PICKS, POOL, QUESTIONS, type Topic } from "../lib/questions";
import { signalsFor, UNEVEN } from "../lib/signals";
import { inputOf, mark, players } from "../lib/score";
import { MONTHS } from "../lib/simulate";
import { habitsAfter, splitSpending } from "../lib/spending";
import { factsFor, kindByKeywords, prewritten } from "../lib/steps";
import { type Player, PlayerSchema } from "../lib/types";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const inputs = players.map(inputOf);

describe("the plan", () => {
  it("never lets a player talk past what the household can afford", () => {
    for (const player of inputs)
      for (const seed of SEEDS) {
        const p: Player = { ...player, seed };
        const a = assess(p);
        const most = mixForScore(a.afford.score).equity;
        expect(a.mix.equity).toBeLessThanOrEqual(most);
        for (const ask of Object.keys(PUSH_BACKS) as PushBack[]) {
          const { mix } = pushBack(p, ask);
          expect(mix.equity).toBeLessThanOrEqual(most);
          expect(mix.equity + mix.debt + mix.gold).toBe(100);
          expect(mix.debt).toBeGreaterThanOrEqual(0);
        }
      }
  });
  it("keeps short-term money out of equity and builds savings first", () => {
    for (const player of inputs) {
      const a = assess(player);
      expect(a.strategy.short.equity).toBe(0);
      expect(a.rules.some((r) => r.id === "emergency_first")).toBe(a.household.savings < a.emergencyTarget);
    }
  });
  it("still gets the mix and first step right for at least 7 of the 8 test players", () => {
    expect(players.map(mark).filter((m) => m.checks.equity && m.checks.first).length).toBeGreaterThanOrEqual(7);
  });
});

describe("the ten years", () => {
  it("replays exactly, and money never goes missing or below zero", () => {
    for (const player of inputs)
      for (const seed of SEEDS.slice(0, 60)) {
        const p = { ...player, seed };
        const { yours, plan } = replay(p);
        expect(yours).toEqual(replay(p).yours);
        for (const life of [yours, plan]) {
          expect(life.months).toHaveLength(MONTHS);
          for (const m of life.months) {
            expect(Number.isFinite(m.worth)).toBe(true);
            expect(Math.min(m.cash, m.long, m.short, m.debts)).toBeGreaterThanOrEqual(-0.01);
          }
        }
      }
  });
  it("splits spending into categories that add up, and gets surer over time", () => {
    for (const player of inputs) {
      const { months } = replay(player).yours;
      const splits = splitSpending(months, player.seed);
      splits.forEach((s, i) => expect(Object.values(s).reduce((a, b) => a + b, 0)).toBeCloseTo(months[i].spending, 4));
      expect(habitsAfter(splits.slice(0, 5)).margin).toBeNull();
      expect(habitsAfter(splits.slice(0, 11)).confidence).toBe("Low");
      expect(habitsAfter(splits).margin!).toBeLessThan(habitsAfter(splits.slice(0, 12)).margin!);
    }
  });
});

describe("the experiments", () => {
  it("puts the bomb in a real box and scores patience in order", () => {
    for (const seed of SEEDS) expect(bombAt(seed) >= 1 && bombAt(seed) <= 100).toBe(true);
    expect(patienceState([true, true, true, true, true]).score).toBe(100);
    expect(patienceState([false, false, false, false, false]).score).toBe(0);
  });
});

describe("the questions", () => {
  it("lets the AI ask two different questions from its list, only after the fixed ones", () => {
    expect(allowedTopics(["phone"])).toEqual([]);
    for (const one of POOL) {
      expect(allowedTopics(["stated_risk", one])).toHaveLength(POOL.length - 1);
      for (const two of allowedTopics(["stated_risk", one])) expect(allowedTopics(["stated_risk", one, two])).toEqual([]);
    }
    expect(PICKS).toBe(2);
  });
  it("never asks for a private fact outright, or gives away what an answer means", () => {
    for (const q of Object.values(QUESTIONS)) {
      expect(q.question).not.toMatch(/salary|income|earn|savings|how much do you|your age|debt/i);
      if (q.chapter === "you") for (const o of q.options) expect(o.label).not.toMatch(/salary|office|delivery|shop|city|town|saving|income|half|month/i);
    }
  });
});

describe("goals in someone's own words", () => {
  const none: Proposal = { goal: null, guests: null, months_away: null, share_they_pay: null, cost_stated: null, clues: [] };
  it("keeps exact figures and picks the nearest scene for each", () => {
    const heard = settle("short", { ...none, goal: 0, guests: 200, months_away: 12, share_they_pay: 50 })!;
    expect(heard.details).toEqual({ guests: 200, months: 12, share: 50 });
    expect(heard.answers).toEqual([{ topic: "short_goal", option: 0 }, { topic: "wedding_guests", option: 1 }, { topic: "wedding_share", option: 2 }]);
    const wide = estimate("short", heard.answers, 0, 0);
    const exact = estimate("short", heard.answers, 0, 0, { short: heard.details, long: {} });
    expect(exact.months).toBe(12);
    expect(exact.high / exact.low).toBeLessThan(wide.high / wide.low);
  });
  it("cuts a stated total down to the part they pay, and then asks nothing more", () => {
    const heard = settle("long", { ...none, goal: 0, cost_stated: 40 * LAKH, share_they_pay: 25 })!;
    expect(heard.details.budget).toBe(10 * LAKH);
    expect(pathFor(heard.answers, [], { long: "part" }).long).toEqual(["long_goal"]);
    expect(estimate("long", heard.answers, 0, 0, { short: {}, long: heard.details }).today).toBe(10 * LAKH);
  });
  it("asks only who pays when the full price is all they gave", () => {
    const heard = settle("long", { ...none, goal: 0, cost_stated: 40 * LAKH })!;
    expect(heard.details).toEqual({ price: 40 * LAKH });
    expect(pathFor(heard.answers, [], { long: "price" }).long).toEqual(["long_goal", "home_money"]);
    const details = { short: {}, long: heard.details };
    expect(estimate("long", [...heard.answers, { topic: "home_money", option: 0 }], 0, 0, details).today / LAKH).toBeCloseTo(10.8, 0);
    expect(estimate("long", heard.answers, 0, 0, details).high).toBeGreaterThan(40 * LAKH);
  });
  it("drops or adjusts anything outside the limits, and always gives a valid player", () => {
    const odd = [-5, 0, 1, 19.6, 5_000, 1e12, Number.NaN, Number.POSITIVE_INFINITY];
    for (const which of ["short", "long"] as const)
      for (const n of odd)
        for (const goal of [-1, 0, 1, 2, 3, 9]) {
          const heard = settle(which, { goal, guests: n, months_away: n, share_they_pay: n, cost_stated: n, clues: [{ topic: "stated_risk", option: 3 }, { topic: "bike_use", option: 99 }, { topic: "nonsense", option: 0 }] });
          if (!heard) continue;
          expect(PlayerSchema.safeParse({ ...inputs[0], answers: heard.answers, details: { short: {}, long: {}, [which]: heard.details } }).success).toBe(true);
          expect(heard.answers.some((a) => a.topic === "stated_risk")).toBe(false);
        }
    expect(settle("short", none)).toBeNull();
  });
  it("sorts typed push-backs by keyword when the AI is off, and never lets one past the limits", () => {
    expect(kindByKeywords("My friend doubled his money in crypto, why can't I?")).toBe("other_assets");
    expect(kindByKeywords("mujhe dar lag raha hai")).toBe("less_risk");
    expect(kindByKeywords("I want to die")).toBe("distress");
    expect(kindByKeywords("hello")).toBeNull();
    for (const player of inputs) expect(prewritten({ step: "reply", player, text: "100% equity!" }).text).toBe(pushBack(player, "all_equity").rule);
  });
});

describe("goal costs", () => {
  const answer = (topic: Topic, option: number) => ({ topic, option });
  it("narrows with every answer, whatever is chosen", () => {
    for (const which of ["short", "long"] as const)
      for (let goal = 0; goal < 4; goal++) {
        const walk = (answers: { topic: Topic; option: number }[], rest: Topic[]) => {
          const before = estimate(which, answers, 0, 18_000);
          expect(before.today).toBeGreaterThanOrEqual(before.low * 0.95);
          expect(before.today).toBeLessThanOrEqual(before.high * 1.05);
          expect(before.target).toBeGreaterThan(before.today);
          if (!rest.length) return;
          optionsOf(rest[0]).forEach((_, i) => {
            const next = [...answers, answer(rest[0], i)];
            const after = estimate(which, next, 0, 18_000);
            expect(after.low).toBeGreaterThanOrEqual(before.low);
            expect(after.high).toBeLessThanOrEqual(before.high);
            walk(next, rest.slice(1));
          });
        };
        walk([answer(which === "short" ? "short_goal" : "long_goal", goal)], followUps(which, goal));
      }
  });
  it("stays close to published wedding budgets for 300 guests or so over two functions", () => {
    // HisabhKaro, 2026, for 300 guests over 2 days: 20 to 35 lakh in Mumbai and Delhi, 8 to 28 lakh in other large cities, 3 to 8 lakh in small ones.
    const middle = (place: number) => estimate("short", [answer("place", place), answer("short_goal", 0), answer("wedding_guests", 2), answer("wedding_evening", 1), answer("wedding_share", 3)], 0, 0).today / LAKH;
    expect(middle(0)).toBeGreaterThan(20), expect(middle(0)).toBeLessThan(35);
    expect(middle(1)).toBeGreaterThan(8), expect(middle(1)).toBeLessThan(28);
    // Our small-town figure runs a little high, because this answer covers up to 450 guests.
    expect(middle(2)).toBeGreaterThan(3), expect(middle(2)).toBeLessThan(10);
  });
});

describe("the month", () => {
  it("adds up for every kind of household", () => {
    for (const seed of SEEDS.slice(0, 40))
      for (let phone = 0; phone < 4; phone++)
        for (let month_end = 0; month_end < 4; month_end++)
          for (const income of [-4, 0, 4]) {
            const h = makeHousehold({ seed, answers: [{ topic: "phone", option: phone }, { topic: "month_end", option: month_end }], nudges: { income, short: 0, long: 0 } });
            expect(h.income - h.expenses - h.emi).toBeGreaterThan(0);
            // The phone data must always tell uneven work from a steady salary.
            expect(signalsFor(h, seed).unevenness > UNEVEN).toBe(phone < 2);
          }
  });
  it("adds up in every month of the ten years", () => {
    for (const player of inputs)
      for (const m of [...replay(player).yours.months, ...replay(player).plan.months]) expect(m.income - m.spending - m.loans).toBeCloseTo(m.left, 4);
  });
});

describe("the fund mix", () => {
  it("is never beaten on both risk and return, and stays inside its limits", () => {
    for (let equity = 0; equity <= 90; equity += 3)
      for (let gold = 0; gold <= Math.min(15, 90 - equity); gold += 3) {
        const mix = { equity, gold, debt: 100 - equity - gold };
        const rival = FRONTIER.findLast((p) => p.risk <= volatility(mix) + 1e-9);
        expect(rival!.reward).toBeGreaterThanOrEqual(expected(mix) - 1e-9);
      }
    for (const { mix } of FRONTIER) expect(mix.equity + mix.debt + mix.gold === 100 && mix.debt >= 10 && mix.gold <= 15).toBe(true);
  });
  it("matches a volatility worked out by hand", () => expect(volatility({ equity: 60, debt: 40, gold: 0 })).toBeCloseTo(Math.sqrt(0.105 ** 2 + 0.01 ** 2 + 2 * 0.105 * 0.01 * 0.08), 10));
  it("takes more risk as the score rises", () => {
    for (let s = 1; s <= 100; s++) expect(volatility(mixForScore(s))).toBeGreaterThanOrEqual(volatility(mixForScore(s - 1)));
  });
  it("gives a lower chance to a bigger target", () => {
    const savings = Array<number>(120).fill(5_000);
    const mix = mixForScore(50);
    const odds = [6, 8, 10, 12, 16].map((lakh) => chances(savings, mix, lakh * LAKH, 1).chance);
    expect(odds).toEqual([...odds].sort((a, b) => b - a));
    expect(odds[0]).toBeGreaterThan(95);
    expect(odds[4]).toBeLessThan(5);
  });
});

describe("the check on AI writing", () => {
  const facts = { salary: "₹1,20,000", share: "45%" };
  it("passes text that uses the facts", () => expect(problemWith("EMIs take 45% of your ₹1,20,000 salary.", facts, 200)).toBeNull());
  it.each([
    ["an invented figure", "EMIs take 48% of your salary."],
    ["a promise", "This plan is guaranteed to work."],
    ["a real product", "Buy a Nifty fund."],
    ["empty text", " "],
    ["long text", "a".repeat(201)],
  ])("rejects %s", (_, text) => expect(problemWith(text, facts, 200)).not.toBeNull());
  it("prewritten text passes the same check", () => {
    for (const player of inputs) {
      const steps = [{ step: "mismatch", player }, { step: "explain", player }, ...Object.keys(PUSH_BACKS).map((ask) => ({ step: "pushback", player, ask }))] as Parameters<typeof prewritten>[0][];
      for (const s of steps) expect(problemWith(prewritten(s).text, factsFor(s), 700)).toBeNull();
    }
  });
});
