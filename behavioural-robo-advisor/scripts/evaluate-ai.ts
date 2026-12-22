/** Asks the live AI about the eight made-up players and saves its replies to read and mark. Costs a few cents. */
import { mkdirSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { askAdvisor, MODEL } from "../lib/advisor";
import { assess } from "../lib/profile";
import { inputOf, players } from "../lib/score";
import type { StepInput } from "../lib/steps";

const client = new Anthropic();
const usage = { input: 0, output: 0 };
const replies = [];
for (const p of players) {
  const player = inputOf(p);
  const steps: StepInput[] = [
    ...[2, 3, 4].map((n) => ({ step: "question" as const, player: { ...player, answers: player.answers.slice(0, n) } })),
    ...(assess(player).mismatch ? [{ step: "mismatch" as const, player }] : []),
    { step: "explain", player },
    { step: "pushback", player, ask: "all_equity" },
  ];
  for (const input of steps) {
    const result = await askAdvisor(client, input);
    usage.input += result.usage.input;
    usage.output += result.usage.output;
    replies.push({ player: p.id, step: input.step, ...result.reply });
    console.log(p.id, input.step, result.reply.ok ? "shown" : `rejected: ${result.reply.reason}`);
  }
}
mkdirSync("data/runs", { recursive: true });
writeFileSync("data/runs/ai-replies.json", JSON.stringify({ model: MODEL, recordedAt: new Date().toISOString(), usage, replies }, null, 2) + "\n");
const shown = replies.filter((r) => r.ok).length;
console.log(`${shown} of ${replies.length} replies passed the rules. Tokens: ${usage.input} in, ${usage.output} out. Saved to data/runs/ai-replies.json.`);
