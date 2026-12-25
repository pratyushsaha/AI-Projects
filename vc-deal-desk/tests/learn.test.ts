import { expect, test } from "vitest";
import { applyPins, EQUAL, learn } from "../lib/learn";
import { CRITERIA } from "../lib/types";
import { allMarks, mark, scored } from "./make";

const all = [scored("strongTeam", allMarks(3, { team: mark(5) })), scored("weakTeam", allMarks(3, { team: mark(1) })), scored("alone", allMarks(5), "Seed", "Fintech")];
const pick = (deal: string, pick = true, reason: "moat" | null = null) => ({ deal, pick, reason });
const sum = (w: typeof EQUAL) => CRITERIA.reduce((a, c) => a + w[c], 0);

test("picking the stronger team, or passing on the weaker one, makes team count for more", () => {
  expect(learn([pick("strongTeam")], all).weights.team).toBeGreaterThan(EQUAL.team);
  expect(learn([pick("weakTeam", false)], all).weights.team).toBeGreaterThan(EQUAL.team);
});
test("a stated reason decides it", () => expect(learn([pick("strongTeam", true, "moat")], all).steps[0].moved).toBe("moat"));
test("learns nothing without a peer to compare with", () => expect(learn([pick("alone")], all).weights).toEqual(EQUAL));
test("one choice moves a weight by only a few points, and none can take over", () => {
  expect(learn([pick("strongTeam")], all).weights.team - EQUAL.team).toBeLessThan(0.06);
  const w = learn(Array.from({ length: 40 }, () => pick("strongTeam")), all).weights;
  expect(w.team).toBeLessThanOrEqual(0.3501);
  expect(Math.min(...Object.values(w))).toBeGreaterThanOrEqual(0.0499);
  expect(sum(w)).toBeCloseTo(1, 3);
});
test("a weight set by hand stays put and the rest share what is left", () => {
  const w = applyPins(EQUAL, { team: 0.4 });
  expect(w.team).toBe(0.4);
  expect(sum(w)).toBeCloseTo(1);
  expect(sum(applyPins(EQUAL, { team: 0.4, risk: 0.4, moat: 0.4 }))).toBeCloseTo(1);
});
