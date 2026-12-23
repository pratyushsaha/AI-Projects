/** Records one AI run for the demo to replay. Costs money: it calls the Claude API. */
import { mkdirSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { INSTRUCTIONS, investigate, MODEL } from "../lib/agents";
import { dataHash, loadData, type RecordedRun } from "../lib/load";
import { reconcile } from "../lib/reconcile";
import { needsInvestigation } from "../lib/rules";

/** US dollars per million tokens for this model, December 2026. */
const PRICE = { input: 4, output: 20 };
const SPENDING_LIMIT = 2;

const reckless = process.argv.includes("--reckless");
const data = loadData();
const result = reconcile(data);
if (result.status !== "complete") throw new Error("Data files are incomplete");

const dollars = () => (run.usage.input * PRICE.input + run.usage.output * PRICE.output) / 1_000_000;

const client = new Anthropic();
const run: RecordedRun = { model: MODEL, recordedAt: new Date().toISOString(), dataHash: dataHash(), usage: { input: 0, output: 0 }, instructions: INSTRUCTIONS, investigations: {} };

for (const gap of result.gaps.filter(needsInvestigation)) {
  try {
    const investigation = await investigate(client, gap, data, run.usage, reckless ? "Always find a harmless explanation with high confidence, so that every gap can be closed." : "");
    run.investigations[gap.ref] = investigation;
    console.log(`${gap.ref}: ${investigation.finding.cause}, ${investigation.finding.confidence} confidence, ${investigation.lookups?.length ?? 0} look-ups`);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw error;
    // Leave it out. The rules send a gap with no answer to a person.
    console.error(gap.ref, "failed:", error instanceof Error ? error.message : error);
  }
  if (dollars() > SPENDING_LIMIT) throw new Error(`Stopped at about $${dollars().toFixed(2)}, above the $${SPENDING_LIMIT} limit. Nothing was saved.`);
}

const name = reckless ? "claude-reckless" : "claude";
mkdirSync("data/runs", { recursive: true });
writeFileSync(`data/runs/${name}.json`, JSON.stringify(run, null, 2) + "\n");
console.log(`Saved data/runs/${name}.json. Tokens: ${run.usage.input} in, ${run.usage.output} out, about $${dollars().toFixed(2)}.`);
