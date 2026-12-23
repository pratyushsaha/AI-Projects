/** Marks the plan against the expected results, next to what a questionnaire on its own would have said. */
import { mixFor } from "./portfolio";
import { assess, level, questionnaireOnly } from "./profile";
import { type Player, PlayerSchema } from "./types";
import file from "../data/players.json";

export type TestPlayer = (typeof file.players)[number];
export const players = file.players;
export const inputOf = (p: TestPlayer): Player => PlayerSchema.parse(p.player);

export function mark(p: TestPlayer) {
  const player = inputOf(p);
  const a = assess(player);
  const first = a.safetyGap > 0 ? "emergency fund" : "invest";
  const [low, high] = p.expected.equity;
  const fits = (equity: number) => equity >= low && equity <= high;
  // Marked on money that has decades to grow, so the dates of the goals do not hide the risk level.
  const equity = mixFor(a.final, 30).equity;
  const baseline = questionnaireOnly(player).equity;
  const checks = {
    said: p.expected.said.split(" or ").includes(level(a.said)),
    did: p.expected.did.split(" or ").includes(level(a.did.score)),
    afford: p.expected.afford.split(" or ").includes(level(a.afford.score)),
    mismatch: p.expected.mismatch === a.mismatch,
    limit: p.expected.limit === "any" || p.expected.limit.split(" or ").includes(a.binding),
    equity: fits(equity),
    first: p.expected.first === first,
  };
  // A questionnaire alone never sees savings or loans, so its first step is always to invest.
  return { a, first, equity, checks, baseline, baselineChecks: { equity: fits(baseline), first: p.expected.first === "invest" } };
}
