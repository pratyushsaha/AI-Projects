import { describe, expect, it } from "vitest";
import { problemWith } from "../lib/figures";
import { bombAt, patienceState } from "../lib/experiments";
import { assess, PUSH_BACKS, type PushBack, pushBack, replay } from "../lib/profile";
import { allowedTopics, TOPICS, type Topic } from "../lib/questions";
import { inputOf, mark, players } from "../lib/score";
import { MONTHS } from "../lib/simulate";
import { habitsAfter, splitSpending } from "../lib/spending";
import { factsFor, prewritten } from "../lib/steps";
import type { Player } from "../lib/types";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const inputs = players.map(inputOf);

describe("the plan", () => {
  it("never lets a player talk past what the household can afford", () => {
    for (const player of inputs)
      for (const seed of SEEDS) {
        const p: Player = { ...player, seed };
        const a = assess(p);
        const most = Math.min(90, Math.max(20, Math.round((20 + 0.7 * a.afford.score) / 5) * 5));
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
  it("always asks about risk within five questions, whatever the AI picks", () => {
    const walk = (asked: Topic[]) => {
      const next = allowedTopics(asked);
      if (next.length === 0) expect(asked).toHaveLength(5), expect(asked).toContain("stated_risk"), expect(new Set(asked).size).toBe(5);
      for (const t of next) walk([...asked, t]);
    };
    walk([]);
    expect(TOPICS).toHaveLength(8);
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
