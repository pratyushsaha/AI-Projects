/** The AI steps. Runs only on the server and in scripts, because it needs the API key. */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { problemWith } from "./figures";
import { allowedTopics } from "./questions";
import { factsFor, type StepInput, type StepOutput } from "./steps";

/** A small, low-cost model is enough here: code makes every decision, and the AI only picks topics and writes a few sentences. */
export const MODEL = "claude-haiku-5-5";
export const MAX_TOKENS = 1_000;

const SHARED = `You are the voice of an educational money game set in India. The player made real choices in a game, but the income, loans and savings are estimates for a made-up household. Code has already made every score, rule and mix, and you cannot change them.

Write in plain, warm English for someone who does not know finance words. Speak to the player as "you", and call the finances "this household". Use only the figures in the facts, written exactly as given, and do not work out new ones. Do not name real companies or funds, promise returns, or judge the player's character. Scores from short games are rough, so say "in the game you..." and not "you are...".`;

const TASKS: Record<StepInput["step"], string> = {
  question: `Choose the topic that would teach us most, given the answers so far, and ask about it as a small, vivid scene from everyday life in India, never as a survey question. Tie it to an earlier answer, such as the goal they named. Do not ask for private facts such as pay, savings or debts. It must make sense with that topic's fixed answer options, which are shown as buttons, so do not list them. Put the question in "text", in at most 30 words. In "why", say in at most 20 words why you chose this topic.`,
  mismatch: `What the player said and what they did do not match. In "text", point out the clearest example in one sentence, then ask what explains it, in at most 45 words in total. Be curious and never accusing. In "why", say in at most 20 words which two facts disagree.`,
  explain: `Explain the plan in "text", in 3 or 4 short sentences and at most 80 words. Start with the reason that mattered most, then what to do first, then the long-term mix. In "why", say in at most 20 words which fact mattered most.`,
  pushback: `The player disagrees with the plan. The rules have already decided what changes. In "text", answer in 2 or 3 short sentences and at most 60 words. Take the wish seriously, say what the rules decided, and give the reason from the facts. In "why", say in at most 20 words which fact you relied on.`,
};

export type Reply = ({ ok: true } & StepOutput) | { ok: false; reason: string };
export type Usage = { input: number; output: number };

export async function askAdvisor(client: Anthropic, input: StepInput): Promise<{ reply: Reply; usage: Usage }> {
  const facts = factsFor(input);
  const topics = input.step === "question" ? allowedTopics(input.player.answers.map((a) => a.topic)) : [];
  const base = { text: z.string(), why: z.string() };
  const schema = topics.length ? z.object({ topic: z.enum(topics as [string, ...string[]]), ...base }) : z.object(base);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: `${SHARED}\n\n${TASKS[input.step]}`,
    messages: [{ role: "user", content: JSON.stringify(facts, null, 1) }],
    output_config: { effort: "low", format: zodOutputFormat(schema) },
  });
  const usage = { input: response.usage.input_tokens, output: response.usage.output_tokens };
  const fail = (reason: string) => ({ reply: { ok: false as const, reason }, usage });
  if (response.stop_reason !== "end_turn") return fail(`it stopped early (${response.stop_reason})`);

  let raw: unknown;
  try {
    raw = JSON.parse(response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""));
  } catch {
    return fail("it was not in the agreed format");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return fail("it was not in the agreed format");
  const output = parsed.data as StepOutput;
  const problem = problemWith(output.text, facts, 700) ?? problemWith(output.why, facts, 250);
  return problem ? fail(problem) : { reply: { ok: true, ...output }, usage };
}
