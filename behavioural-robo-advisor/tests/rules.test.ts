import { describe, expect, it } from "vitest";
import { problemWith } from "../lib/figures";
import { bombAt, patienceState } from "../lib/experiments";
import { assess, monthlySplit, PUSH_BACKS, type PushBack, pushBack, replay } from "../lib/profile";
import { estimate, LAKH } from "../lib/goals";
import { makeHousehold } from "../lib/household";
import { chances, expected, FRONTIER, mixForScore, nextTo, rebalanceExample, swingUnmixed, volatility } from "../lib/portfolio";
import { evidenceFor, type Moment, needs, plainInsights, WANTED, wrongAboutGoals } from "../lib/insights";
import { allowedTopics, followUps, optionsOf, PICKS, POOL, QUESTIONS, type Topic } from "../lib/questions";
import { signalsFor, UNEVEN } from "../lib/signals";
import { inputOf, mark, players } from "../lib/score";
import { MONTHS } from "../lib/simulate";
import { habitsAfter, splitSpending } from "../lib/spending";
import { ABOUT, factsFor, prewritten } from "../lib/steps";
import type { Player } from "../lib/types";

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

describe("the insights", () => {
  const moments = Object.keys(WANTED) as Moment[];
  const everyone = inputs.flatMap((player) => SEEDS.slice(0, 10).map((seed) => ({ ...player, seed })));
  it("each lean on real evidence and use only its figures", () => {
    for (const player of everyone) for (const moment of moments) {
      const evidence = evidenceFor(player, moment);
      const found = plainInsights(player, moment);
      expect(found).toHaveLength(WANTED[moment]);
      expect(new Set(evidence.map((e) => e.id)).size).toBe(evidence.length);
      for (const x of found) {
        const used = evidence.filter((e) => x.based_on.includes(e.id)).map((e) => e.text);
        expect(used).toHaveLength(x.based_on.length);
        expect(used.length).toBeGreaterThanOrEqual(2);
        expect(problemWith(x.title, used, 90)).toBeNull();
        expect(problemWith(x.text, used, 400), x.text).toBeNull();
      }
    }
  });
  it("differ between players", () => {
    const said = new Set(inputs.map((p) => JSON.stringify(plainInsights(p, "you"))));
    expect(said.size).toBe(inputs.length);
  });
  it("say nothing about nerves before the ten years are played", () => {
    for (const player of inputs) for (const moment of ["month", "goals"] as const) expect(evidenceFor(player, moment).map((e) => e.id)).not.toEqual(expect.arrayContaining(["boxes"]));
  });
  it("adds both goals up", () => {
    for (const player of inputs) { const n = needs(player); expect(n.short + n.long).toBe(n.both); }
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

describe("insights about both goals", () => {
  const short = inputs.filter((p) => needs(p).both > needs(p).spare);
  it("says how much is missing", () => {
    expect(short.length).toBeGreaterThan(3);
    for (const p of short) expect(evidenceFor(p, "goals").find((e) => e.id === "left_over")!.text).toContain("short of what both need");
  });
  it("rejects a claim that both fit when they do not", () => {
    // Written by the real AI on the live site.
    for (const title of ["Your two goals fit into your monthly budget", "Your monthly plan covers both goals with room", "Your two goals fit comfortably within your month"]) expect(wrongAboutGoals(short[0], title)).not.toBeNull();
    for (const title of ["One goal fits today, but not both", "Your goals need more than your month has", "The wedding fits only if it is smaller"]) expect(wrongAboutGoals(short[0], title)).toBeNull();
  });
  it("never rejects the insights written by code", () => {
    for (const p of inputs) for (const x of plainInsights(p, "goals")) for (const words of [x.title, x.text]) expect(wrongAboutGoals(p, words)).toBeNull();
  });
});

describe("the portfolio section", () => {
  it("splits the month so it adds up", () => {
    for (const base of inputs) for (const seed of SEEDS.slice(0, 20)) {
      const player = { ...base, seed };
      const { spare, now, later } = monthlySplit(player, assess(player).mix);
      for (const s of now ? [now, later] : [later]) {
        const parts = [s.savings, s.near, s.equity, s.debt, s.gold];
        expect(parts.reduce((x, y) => x + y, 0)).toBe(spare);
        for (const n of parts) expect(n).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it("sends money where the ten-year plan does", () => {
    for (const player of inputs) {
      const { spare, now, later } = monthlySplit(player, assess(player).mix);
      // Savings beyond the emergency fund all go in at the start, so an ordinary month is the second one. Amounts vary a little from month to month, so compare shares.
      const { short, long } = replay(player).plan.months[1].added;
      if (now) {
        expect(long).toBe(0);
        expect(short > 0).toBe(now.near > 0);
      } else expect(Math.abs(short / (short + long) - later.near / spare)).toBeLessThan(0.1);
    }
  });
  it("moves along the curve, and never offers more return for less risk", () => {
    for (const { mix } of FRONTIER) {
      const { here, there, up } = nextTo(mix);
      expect(there.mix.equity === mix.equity).toBe(false);
      expect(Math.sign(there.typical - here.typical)).toBe(up ? 1 : -1);
      expect(Math.sign(there.bad - here.bad)).toBe(up ? 1 : -1);
      expect(volatility(mix)).toBeLessThanOrEqual(swingUnmixed(mix));
    }
  });
  it("puts the drifted example back in balance", () => {
    for (const { mix } of FRONTIER) {
      const e = rebalanceExample(mix);
      expect(e.drifted.equity + e.drifted.debt + e.drifted.gold).toBe(100);
      expect(e.toDebt + e.toGold).toBe(e.sell);
      expect(Math.abs(((e.drifted.equity / 100) * e.total - e.sell) / e.total - mix.equity / 100)).toBeLessThan(0.01);
    }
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
      const steps = [{ step: "mismatch", player }, { step: "explain", player }, { step: "portfolio", player }, ...Object.keys(PUSH_BACKS).map((ask) => ({ step: "pushback", player, ask })), ...Object.keys(ABOUT).map((about) => ({ step: "answer", player, about }))] as Parameters<typeof prewritten>[0][];
      for (const s of steps) expect(problemWith(prewritten(s).text, factsFor(s), 700)).toBeNull();
    }
  });
});
