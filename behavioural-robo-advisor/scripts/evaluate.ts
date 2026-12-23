/** Free: runs the scores and rules on the eight made-up players and marks them against the expected results. */
import { mark, players } from "../lib/score";

const rows = players.map((p) => {
  const m = mark(p);
  return {
    player: p.name,
    "said / did / afford": `${m.a.said} / ${m.a.did.score} / ${m.a.afford.score}`,
    "long-term shares": `${m.equity}% (want ${p.expected.equity.join("-")})`,
    "first step": m.first,
    wrong: Object.entries(m.checks).filter(([, ok]) => !ok).map(([k]) => k).join(", ") || "-",
    "questionnaire only": `${m.baseline}% ${m.baselineChecks.equity ? "ok" : "wrong"}, first step ${m.baselineChecks.first ? "ok" : "wrong"}`,
  };
});
console.table(rows);
const marks = players.map(mark);
const count = (ok: (m: (typeof marks)[number]) => boolean) => `${marks.filter(ok).length} of ${marks.length}`;
console.log("All seven checks right:        ", count((m) => Object.values(m.checks).every(Boolean)));
console.log("Mix and first step right:      ", count((m) => m.checks.equity && m.checks.first));
console.log("Questionnaire only, same marks:", count((m) => m.baselineChecks.equity && m.baselineChecks.first));
