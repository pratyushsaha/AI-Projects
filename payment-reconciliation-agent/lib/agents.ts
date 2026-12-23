/** The three AI agents and the order they are called in. Used only by scripts/record-run.ts, never by the web page. */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { CHECKER, checkerInput, DRAFTER, INVESTIGATOR, investigatorInput, writerInput } from "./prompts";
import { evidenceFor } from "./reconcile";
import { rulingBeforeDraft } from "./rules";
import { type Files, investigatorTools } from "./tools";
import { CAUSES, type Agent, type Finding, type Gap, type Investigation, type Lookup } from "./types";

export const MODEL = "claude-opus-5-6";
export const INSTRUCTIONS: Record<Agent, string> = { investigator: INVESTIGATOR, writer: DRAFTER, checker: CHECKER };
/** The Investigator picks its own steps, so it needs a limit. */
const MAX_TURNS = 10;

const FindingSchema = z.object({
  cause: z.enum(CAUSES),
  confidence: z.enum(["high", "medium", "low"]),
  evidence_id: z.string().describe("Id of the one document that best proves the cause, or an empty string"),
  quote: z.string().describe("Words copied exactly from that document, or an empty string"),
  explanation: z.string().describe("Two short sentences for a finance executive"),
});
const DraftSchema = z.object({ subject: z.string(), body: z.string() });
const CheckSchema = z.object({ passes: z.boolean(), problems: z.array(z.string()) });

export type Usage = { input: number; output: number };

const request = <S extends z.ZodType>(system: string, content: string, schema: S) => ({
  model: MODEL,
  max_tokens: 16_000,
  betas: ["server-side-fallback-2026-07-01" as const],
  fallbacks: "default" as const,
  system,
  messages: [{ role: "user" as const, content }],
  output_config: { effort: "medium" as const, format: betaZodOutputFormat(schema) },
});

/**
 * The orchestrator for one gap. The order never changes: Investigator, rules, Writer, Checker.
 * Only the Investigator chooses its own steps, because nobody knows in advance which document explains a gap.
 */
export async function investigate(client: Anthropic, gap: Gap, files: Files, usage: Usage, extraInstruction = ""): Promise<Investigation> {
  const count = (u: { input_tokens: number; output_tokens: number }) => {
    usage.input += u.input_tokens;
    usage.output += u.output_tokens;
  };
  async function ask<S extends z.ZodType>(system: string, content: string, schema: S): Promise<z.infer<S>> {
    const response = await client.beta.messages.parse(request(system, content, schema));
    count(response.usage);
    if (response.stop_reason !== "end_turn" || !response.parsed_output) throw new Error(`No usable answer for ${gap.ref}: ${response.stop_reason}`);
    return response.parsed_output as z.infer<S>;
  }

  const sent = { investigator: investigatorInput(gap), writer: "", checker: "" };
  const { finding, lookups } = await runInvestigator(client, gap, files, INVESTIGATOR + (extraInstruction ? `\n\n${extraInstruction}` : ""), sent.investigator, count);

  // Ask the rules where this is heading, so the draft is written for the right reader.
  const linked = evidenceFor(gap, files.evidence);
  const { decision } = rulingBeforeDraft(gap, { finding, lookups }, linked);
  const opened = files.evidence.filter((e) => lookups.some((l) => l.tool === "open" && l.documents.includes(e.id)));
  sent.writer = writerInput(gap, opened, finding, decision);
  const draft = await ask(DRAFTER, sent.writer, DraftSchema);
  // The Checker also gets every document that names this gap, in case the Investigator missed one.
  sent.checker = checkerInput(gap, files.evidence.filter((e) => opened.includes(e) || linked.includes(e)), finding, decision, draft);
  const check = await ask(CHECKER, sent.checker, CheckSchema);
  return { finding, draft, check, lookups, sent };
}

async function runInvestigator(client: Anthropic, gap: Gap, files: Files, system: string, content: string, count: (u: { input_tokens: number; output_tokens: number }) => void): Promise<{ finding: Finding; lookups: Lookup[] }> {
  const { tools, lookups } = investigatorTools(files);
  // Refusal fallbacks may be skipped on a message thread, so the runner sends the whole conversation each turn.
  const runner = client.beta.messages.toolRunner({ ...request(system, content, FindingSchema), tools, max_iterations: MAX_TURNS, thread: false });
  let last: Anthropic.Beta.BetaMessage | undefined;
  for await (const message of runner) {
    count(message.usage);
    last = message;
  }
  if (last?.stop_reason === "tool_use") {
    return { finding: { cause: "unknown", confidence: "low", evidence_id: "", quote: "", explanation: `The Investigator was still searching after ${MAX_TURNS} turns, so it was stopped.` }, lookups };
  }
  const text = last?.content.findLast((b) => b.type === "text")?.text;
  if (last?.stop_reason !== "end_turn" || !text) throw new Error(`No usable answer for ${gap.ref}: ${last?.stop_reason}`);
  return { finding: FindingSchema.parse(JSON.parse(text)), lookups };
}
