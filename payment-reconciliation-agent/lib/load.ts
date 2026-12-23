/** Reads the data files from disk. Runs at build time and in scripts, never in the browser. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseBank, parseOrders, parseSettlements } from "./csv";
import type { Agent, Decision, Evidence, Investigation } from "./types";

const path = (name: string) => join(process.cwd(), "data", name);
const read = (name: string) => readFileSync(path(name), "utf8");
const INPUTS = ["orders.csv", "settlement-report.csv", "bank-statement.csv", "evidence.json"];

export type AnswerKey = { cases: { case: number; title: string; gap: string; cause: string; decision: Decision; why: string }[] };
export type RecordedRun = {
  model: string;
  recordedAt: string;
  dataHash: string;
  usage: { input: number; output: number };
  /** The standing instructions each agent had in this run. */
  instructions: Record<Agent, string>;
  investigations: Record<string, Investigation>;
};

export const dataHash = () => createHash("sha256").update(INPUTS.map(read).join("\0")).digest("hex").slice(0, 16);

export function loadData() {
  return {
    orders: parseOrders(read("orders.csv")),
    settlements: parseSettlements(read("settlement-report.csv")),
    bank: parseBank(read("bank-statement.csv")),
    evidence: JSON.parse(read("evidence.json")) as Evidence[],
    key: JSON.parse(read("answer-key.json")) as AnswerKey,
  };
}

/** Returns a saved AI run, but only if it was recorded on the data as it stands now. */
export function loadRun(name: "claude" | "claude-reckless"): RecordedRun | null {
  if (!existsSync(path(`runs/${name}.json`))) return null;
  const run = JSON.parse(read(`runs/${name}.json`)) as RecordedRun;
  return run.dataHash === dataHash() ? run : null;
}
