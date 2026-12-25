/** The only door to the AI. Checks the request, checks the budget, runs one step and keeps nothing from uploaded decks. */
import Anthropic from "@anthropic-ai/sdk";
import { Redis } from "@upstash/redis";
import { MODEL, runStep, type StepInput, StepSchema } from "../../../lib/agents";
import { memoryStore, RESERVE, SAMPLE_DAYS, sampleKey, settle, spendKeys, type Store, take } from "../../../lib/budget";
import { type AiAgent, INSTRUCTIONS } from "../../../lib/prompts";

export const maxDuration = 300;

const AGENT: Record<StepInput["step"], AiAgent> = { read: "reader", map: "researcher", score: "scorer", prep: "prep", review: "reviewer" };

const has = (...names: string[]) => names.some((n) => process.env[n]);
const local = process.env.NODE_ENV !== "production" ? memoryStore() : null;
function getStore(): Store | null {
  if (has("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL") && has("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN")) return Redis.fromEnv({ automaticDeserialization: false }) as unknown as Store;
  return local;
}
const no = (status: number, error: string) => Response.json({ error }, { status });
const dollars = (name: string, usual: number) => Number(process.env[name]) || usual;

export async function POST(request: Request) {
  const store = getStore();
  if (!has("ANTHROPIC_API_KEY") || !store) return no(503, "Live AI isn’t switched on here yet.");
  const parsed = StepSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return no(400, "That request wasn’t in the right form.");
  const sample = request.headers.get("x-sample") === "1";
  const step = parsed.data;
  // Samples are read from their text alone. A picture could be swapped, and the answer is shared with other visitors.
  const input = sample && step.step === "read" ? { ...step, pictures: [] } : step;

  const saveAs = sampleKey(input, `${MODEL}\0${INSTRUCTIONS[AGENT[step.step]]}`);
  if (sample) {
    const saved = await store.get(saveAs).catch(() => null);
    if (typeof saved === "string") return Response.json({ data: JSON.parse(saved) });
  }

  const keys = spendKeys(request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local", process.env.ANTHROPIC_API_KEY!);
  const reserved = RESERVE[input.step];
  let real = 0;
  let finished = false;
  try {
    const room = await take(store, keys, reserved, { everyone: dollars("DAILY_LIMIT_USD", 5), visitor: dollars("VISITOR_LIMIT_USD", 3) });
    if (room !== "ok") return no(429, room === "visitor" ? "You’ve reached today’s AI limit for one visitor. What has been read stays here, and the limit resets at midnight, India time." : "Today’s shared AI budget is used up. It resets at midnight, India time.");
  } catch {
    return no(503, "The spending limit couldn’t be checked, so nothing was sent to the AI.");
  }
  try {
    const data = await runStep(new Anthropic({ timeout: 280_000, maxRetries: 1 }), input, (d) => void (real += d));
    finished = true;
    if (sample) await store.set(saveAs, JSON.stringify(data), { ex: SAMPLE_DAYS }).catch(() => {});
    return Response.json({ data });
  } catch (error) {
    // Never log what was in the deck, only what went wrong.
    console.error(`${input.step} failed:`, error instanceof Anthropic.APIError ? `${error.name} ${error.status}` : error instanceof Error ? error.name : "unknown");
    if (error instanceof Anthropic.APIError && /credit balance/i.test(error.message)) return no(503, "This site’s AI account is out of credit.");
    if (error instanceof Anthropic.APIError && (error.status === 429 || error.status === 529)) return no(503, "The AI is busy. Try again in a minute.");
    return no(502, "The AI couldn’t finish this step.");
  } finally {
    // A request that broke halfway may still have cost something, so keep what was set aside.
    await settle(store, keys, reserved, finished ? real : Math.max(real, reserved)).catch(() => {});
  }
}
