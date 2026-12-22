/** Marks the plan against the expected results, next to what a questionnaire-only advisor would have said. */
import { assess, level, questionnaireOnly } from "./profile";
import { type Player, PlayerSchema } from "./types";
import file from "../data/players.json";

export type TestPlayer = (typeof file.players)[number];
export const players = file.players;
export const inputOf = (p: TestPlayer): Player => PlayerSchema.parse(p.player);

export function mark(p: TestPlayer) {
  const player = inputOf(p);
  const a = assess(player);
  const first = a.emergencyGap > 0 ? "emergency fund" : a.strategy.bonusToLoan > 0 ? "loan" : "invest";
  const [low, high] = p.expected.equity;
  const fits = (equity: number) => equity >= low && equity <= high;
  const baseline = questionnaireOnly(player.answers).long.equity;
  const checks = {
    said: p.expected.said.split(" or ").includes(level(a.said)),
    did: p.expected.did.split(" or ").includes(level(a.did.score)),
    afford: p.expected.afford.split(" or ").includes(level(a.afford.score)),
    mismatch: p.expected.mismatch === a.mismatch,
    limit: p.expected.limit === "any" || p.expected.limit.split(" or ").includes(a.binding),
    equity: fits(a.mix.equity),
    first: p.expected.first === first,
  };
  // A questionnaire alone never sees savings or loans, so its first step is always to invest.
  return { a, first, checks, baseline, baselineChecks: { equity: fits(baseline), first: p.expected.first === "invest" } };
}
