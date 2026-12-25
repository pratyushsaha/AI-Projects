/** Which model each agent uses, and what it costs. Judgement stays on the strongest one. Work that code can check goes to a cheaper one. */
import type { AiAgent } from "./prompts";

export const MODELS: Record<AiAgent, string> = {
  reader: "claude-sonnet-5-6",
  // Most of what a search costs is reading the pages it finds, so this is where a cheap model saves the most.
  researcher: "claude-haiku-5-5",
  scorer: "claude-opus-5-6",
  prep: "claude-sonnet-5-6",
  reviewer: "claude-opus-5-6",
};
/** A setting such as READER_MODEL changes a model without touching the code. */
export const modelOf = (agent: AiAgent) => process.env[`${agent.toUpperCase()}_MODEL`]?.trim() || MODELS[agent];

/** US dollars, December 2026: per million tokens, and per web search. */
type Price = { input: number; output: number };
const OPUS: Price = { input: 4, output: 20 };
const PRICES: [string, Price][] = [
  ["claude-opus-5-", OPUS],
  ["claude-sonnet-5-", { input: 2, output: 10 }],
  ["claude-haiku-5-5", { input: 0.1, output: 0.5 }],
];
const SEARCH = 0.01;
/** Haiku charges five times as much for a prompt longer than this. */
const LONG = 100_000;

export function cost(model: string, input: number, output: number, searches: number): number {
  // An unknown model counts at the highest price used here, so the spending limit still holds.
  const price = PRICES.find(([start]) => model.startsWith(start))?.[1] ?? OPUS;
  const long = model.startsWith("claude-haiku-5-5") && input > LONG ? 5 : 1;
  return (long * (input * price.input + output * price.output)) / 1_000_000 + searches * SEARCH;
}
/** Haiku can't hand a declined request to another model. */
export const canFallBack = (model: string) => !model.startsWith("claude-haiku");
