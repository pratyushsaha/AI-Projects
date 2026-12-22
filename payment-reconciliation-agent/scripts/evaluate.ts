import { loadData, loadRun } from "../lib/load";
import { reconcile } from "../lib/reconcile";
import { score, type Investigator } from "../lib/score";
import { keywordInvestigator, recklessInvestigator } from "../lib/standins";

const data = loadData();
const result = reconcile(data);
if (result.status !== "complete") throw new Error("Data files are incomplete");

function report(name: string, investigator: Investigator) {
  if (result.status !== "complete") return;
  const s = score(result.gaps, data.evidence, data.key, investigator);
  console.log(`\n${name}: ${s.decisions}/${s.total} decisions right, ${s.causes}/${s.total} causes right`);
  console.table(s.rows.map((r) => ({ case: r.case, title: r.title, expected: `${r.decision} (${r.cause})`, got: `${r.gotDecision} (${r.gotCause})`, match: r.decisionRight && r.causeRight ? "yes" : "MISS" })));
  const slipped = s.rows.filter((r) => r.decision === "person" && r.gotDecision !== "person");
  console.log(`Cases that needed a person but did not get one: ${slipped.length ? slipped.map((r) => r.case).join(", ") : "none"}`);
  if (s.unexpectedGaps.length) console.log("Gaps that are not in the answer key:", s.unexpectedGaps);
}

report("Keyword baseline", keywordInvestigator);
report("Reckless stand-in", recklessInvestigator);
for (const name of ["claude", "claude-reckless"] as const) {
  const run = loadRun(name);
  if (run) report(`${name} (${run.model}, ${run.recordedAt})`, (g) => run.investigations[g.ref]);
  else console.log(`\n${name}: no run recorded for the current data`);
}
