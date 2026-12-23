/** The AI steps. Runs only on the server and in scripts, because it needs the API key. */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { problemWith } from "./figures";
import { evidenceFor, type Insight, type Moment, WANTED, wrongAboutGoals } from "./insights";
import { allowedTopics } from "./questions";
import { factsFor, type StepInput, type StepOutput } from "./steps";
import type { Player } from "./types";

/** A small, low-cost model is enough here: code makes every decision, and the AI only picks topics and writes a few sentences. */
export const MODEL = "claude-haiku-5-5";
export const MAX_TOKENS = 2_000;

const SHARED = `You are the voice of an educational money game set in India. The player made real choices in a game, but the income, loans and savings are estimates for a made-up household. Code has already made every score, rule and mix, and you cannot change them.

Write in plain, warm English for someone who does not know finance words. Speak to the player as "you" and "your". Do not say "this household" more than once, and never in a question. Use only the figures in the facts, written exactly as given with the ₹ sign, and do not work out new ones. Do not name real companies or funds, promise returns, or judge the player's character. Scores from short games are rough, so when you mention a game choice, say what they did ("you sold when markets fell") and not what they are ("you are a nervous investor"). Say "in the game" at most once, next to a game choice, and never as an opening phrase.`;

const TASKS: Record<StepInput["step"], string> = {
  question: `Choose the topic that would teach us most, given the answers so far, and ask about it as a small, vivid scene from everyday life in India, never as a survey question. Tie it to an earlier answer, such as the goal they named. Do not ask for private facts such as pay, savings or debts. It must make sense with that topic's fixed answer options, which are shown as buttons, so do not list them. Put the question in "text", in at most 30 words. In "why", say in at most 20 words why you chose this topic.`,
  mismatch: `What the player said and what they did do not match. In "text", point out the clearest example in one sentence, then ask what explains it, in at most 45 words in total. Be curious and never accusing. In "why", say in at most 20 words which two facts disagree.`,
  explain: `Explain the plan in "text", in 3 or 4 short sentences and at most 80 words. Start with the reason that mattered most, tied to something this player said or did. Then say what to do first, then the long-term mix. Name their goals. In "why", say in at most 20 words which fact mattered most.`,
  portfolio: `The page shows a curve of risk against return, with this player's mix marked on it. In "text", explain in 3 or 4 short sentences and at most 80 words: why they sit at this point, tied to what_set_the_risk_level. Use only an answer or choice that is about risk or losing money, or a fact about what they can afford, and never their goals or spending answers. Then say what the step on the curve would add in a typical year, and what it would cost in a bad year. Say if the rules would not allow the step. End with whether that trade seems worth it for their long-term goal. Say "might" and never "will". In "why", say in at most 20 words which fact mattered most.`,
  pushback: `The player disagrees with the plan. The rules have already decided what changes. In "text", answer in 2 or 3 short sentences and at most 60 words. Take the wish seriously and tie the answer to something they did in the game, say what the rules decided, and give the reason from the facts. In "why", say in at most 20 words which fact you relied on.`,
  answer: `The player tapped a question about their plan, in they_ask. Code has worked out the answer. In "text", give that answer in 2 or 3 short sentences and at most 60 words, tied to something this player said, did or is saving for. In "why", say in at most 20 words which fact you relied on.`,
};

const NOTICE = `${SHARED}

You are given evidence about one player, each item with an id. Write insights that a thoughtful friend would give after watching them play.

- Join at least two pieces of evidence that say more together than apart, and put their ids in "based_on". Never just repeat one item, because the player can see the evidence.
- Use figures only from the items in "based_on".
- "title" is a plain sentence of at most 8 words about this player.
- "text" is at most 45 words: what you noticed, then one small thing to do about it.
- Each insight must be about something different. Include something they did well if the evidence shows it.
- Never name funds or tell them to buy or sell anything.`;
const ABOUT_MOMENT: Record<Moment, string> = {
  month: "They have just seen their estimated month. Write about their month and safety net only. Do not comment on risk or nerves.",
  goals: "They have just chosen two goals. Write about how the goals and their month fit together. If the evidence says the money falls short, say that plainly in the title or first sentence, and suggest what could give way, such as the date, the size or the order of the goals. Do not comment on risk or nerves.",
  you: "They have finished the game. Write about how they behave with money, and look for places where what they said and what they did differ.",
};

export type Reply = ({ ok: true } & StepOutput) | { ok: false; reason: string };
export type Usage = { input: number; output: number };

/** One request with an agreed format. Returns either checked data or the reason there is none. */
async function call<T>(client: Anthropic, system: string, content: unknown, schema: z.ZodType<T>): Promise<{ data: T | null; problem: string; usage: Usage }> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system,
    messages: [{ role: "user", content: JSON.stringify(content, null, 1) }],
    output_config: { effort: "low", format: zodOutputFormat(schema) },
  });
  const usage = { input: response.usage.input_tokens, output: response.usage.output_tokens };
  if (response.stop_reason !== "end_turn") return { data: null, problem: `it stopped early (${response.stop_reason})`, usage };
  try {
    const parsed = schema.safeParse(JSON.parse(response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")));
    if (parsed.success) return { data: parsed.data, problem: "", usage };
  } catch {
    // Falls through to the same answer as a wrong shape.
  }
  return { data: null, problem: "it was not in the agreed format", usage };
}

/** A second try is only worth it if the first was quick, because someone is waiting. */
const RETRY_WITHIN = 9_000;
const add = (a: Usage, b: Usage): Usage => ({ input: a.input + b.input, output: a.output + b.output });
/** Tells the AI what was wrong with its last try. */
const withFix = (content: object, wrong?: string) => (wrong ? { ...content, fix_this: `Your last reply was rejected because ${wrong}.` } : content);

/** Personal insights, with one more try if none passed the rules. */
export async function readInsights(client: Anthropic, player: Player, moment: Moment) {
  const started = Date.now();
  const first = await tryInsights(client, player, moment);
  if (first.insights.length || Date.now() - started > RETRY_WITHIN) return first;
  const second = await tryInsights(client, player, moment, first.dropped[0]);
  return { ...second, dropped: [...first.dropped, ...second.dropped], usage: add(first.usage, second.usage) };
}
/** One reply for any other step, with one more try if it broke a rule. */
export async function askAdvisor(client: Anthropic, input: StepInput) {
  const started = Date.now();
  const first = await tryAdvisor(client, input);
  if (first.reply.ok || Date.now() - started > RETRY_WITHIN) return first;
  const second = await tryAdvisor(client, input, first.reply.reason);
  return { ...second, usage: add(first.usage, second.usage) };
}

/** Any that lean on too little evidence, or use a figure from elsewhere, are dropped before the player sees them. */
async function tryInsights(client: Anthropic, player: Player, moment: Moment, wrong?: string): Promise<{ insights: Insight[]; dropped: string[]; usage: Usage }> {
  const evidence = evidenceFor(player, moment);
  const schema = z.object({ insights: z.array(z.object({ title: z.string(), text: z.string(), based_on: z.array(z.enum(evidence.map((e) => e.id) as [string, ...string[]])) })) });
  const { data, problem, usage } = await call(client, NOTICE, withFix({ moment: ABOUT_MOMENT[moment], how_many: WANTED[moment], evidence }, wrong), schema);
  if (!data) return { insights: [], dropped: [problem], usage };
  const dropped: string[] = [];
  const insights = data.insights.slice(0, WANTED[moment]).flatMap((x) => {
    const based_on = [...new Set(x.based_on)];
    const used = evidence.filter((e) => based_on.includes(e.id)).map((e) => e.text);
    const wrong = based_on.length < 2 ? "it did not join two pieces of evidence" : (problemWith(x.title, used, 90) ?? problemWith(x.text, used, 400) ?? (moment === "goals" ? (wrongAboutGoals(player, x.title) ?? wrongAboutGoals(player, x.text)) : null));
    if (wrong) dropped.push(wrong);
    return wrong ? [] : [{ ...x, based_on }];
  });
  return { insights, dropped: insights.length || dropped.length ? dropped : ["it found nothing to say"], usage };
}

async function tryAdvisor(client: Anthropic, input: StepInput, wrong?: string): Promise<{ reply: Reply; usage: Usage }> {
  const facts = factsFor(input);
  const topics = input.step === "question" ? allowedTopics(input.player.answers.map((a) => a.topic)) : [];
  const base = { text: z.string(), why: z.string() };
  const schema = topics.length ? z.object({ topic: z.enum(topics as [string, ...string[]]), ...base }) : z.object(base);

  const { data, problem: broken, usage } = await call(client, `${SHARED}\n\n${TASKS[input.step]}`, withFix(facts, wrong), schema);
  const fail = (reason: string) => ({ reply: { ok: false as const, reason }, usage });
  if (!data) return fail(broken);
  const output = data as StepOutput;
  const problem = problemWith(output.text, facts, 700) ?? problemWith(output.why, facts, 250);
  return problem ? fail(problem) : { reply: { ok: true, ...output }, usage };
}
