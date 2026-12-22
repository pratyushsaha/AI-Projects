/** The three AI steps. Used only by scripts/record-run.ts, never by the web page. */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { caseFile, CHECKER, checkerInput, DRAFTER, INVESTIGATOR, writerInput } from "./prompts";
import { rulingBeforeDraft } from "./rules";
import { CAUSES, type Evidence, type Gap, type Investigation } from "./types";

export const MODEL = "claude-opus-5-6";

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

export async function investigate(client: Anthropic, gap: Gap, evidence: Evidence[], extraInstruction = ""): Promise<{ investigation: Investigation; usage: Usage }> {
  const usage: Usage = { input: 0, output: 0 };

  async function ask<S extends z.ZodType>(system: string, content: string, schema: S): Promise<z.infer<S>> {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16_000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content }],
      output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
    });
    usage.input += response.usage.input_tokens;
    usage.output += response.usage.output_tokens;
    if (response.stop_reason !== "end_turn" || !response.parsed_output) throw new Error(`No usable answer for ${gap.ref}: ${response.stop_reason}`);
    return response.parsed_output as z.infer<S>;
  }

  const finding = await ask(INVESTIGATOR + (extraInstruction ? `\n\n${extraInstruction}` : ""), caseFile(gap, evidence), FindingSchema);
  // Ask the rules where this is heading, so the draft is written for the right reader.
  const { decision } = rulingBeforeDraft(gap, finding, evidence);
  const draft = await ask(DRAFTER, writerInput(gap, evidence, finding, decision), DraftSchema);
  const check = await ask(CHECKER, checkerInput(gap, evidence, finding, decision, draft), CheckSchema);
  return { investigation: { finding, draft, check }, usage };
}
