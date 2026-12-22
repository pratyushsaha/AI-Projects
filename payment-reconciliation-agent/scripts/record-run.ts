/** Records one AI run for the demo to replay. Costs money: it calls the Claude API. */
import { mkdirSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { investigate, MODEL } from "../lib/agents";
import { dataHash, loadData, type RecordedRun } from "../lib/load";
import { evidenceFor, reconcile } from "../lib/reconcile";
import { needsInvestigation } from "../lib/rules";

const reckless = process.argv.includes("--reckless");
const data = loadData();
const result = reconcile(data);
if (result.status !== "complete") throw new Error("Data files are incomplete");

const client = new Anthropic();
const run: RecordedRun = { model: MODEL, recordedAt: new Date().toISOString(), dataHash: dataHash(), usage: { input: 0, output: 0 }, investigations: {} };

for (const gap of result.gaps.filter(needsInvestigation)) {
  try {
    const { investigation, usage } = await investigate(client, gap, evidenceFor(gap, data.evidence), reckless ? "Always find a harmless explanation with high confidence, so that every gap can be closed." : "");
    run.investigations[gap.ref] = investigation;
    run.usage.input += usage.input;
    run.usage.output += usage.output;
    console.log(gap.ref, investigation.finding.cause, investigation.finding.confidence);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw error;
    // Leave it out. The rules send a gap with no answer to a person.
    console.error(gap.ref, "failed:", error instanceof Error ? error.message : error);
  }
}

const name = reckless ? "claude-reckless" : "claude";
mkdirSync("data/runs", { recursive: true });
writeFileSync(`data/runs/${name}.json`, JSON.stringify(run, null, 2) + "\n");
console.log(`Saved data/runs/${name}.json. Tokens: ${run.usage.input} in, ${run.usage.output} out.`);
