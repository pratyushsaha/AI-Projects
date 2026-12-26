/** The only door to the AI. Checks the request, checks the budget, runs one step and keeps nothing from uploaded decks. */
import { readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { Redis } from "@upstash/redis";
import { mapIndustry, runStep, type StepInput, StepSchema } from "../../../lib/agents";
import { MAP_DAYS, mapKeyFor, memoryStore, RESERVE, SAMPLE_DAYS, sampleKey, settle, spendKeys, type Store, take } from "../../../lib/budget";
import { modelOf } from "../../../lib/models";
import { type AiAgent, INSTRUCTIONS } from "../../../lib/prompts";
import savedSamples from "../../../lib/saved-samples.json";
import type { SectorMap } from "../../../lib/types";

export const maxDuration = 300;

const AGENT: Record<StepInput["step"], AiAgent> = { read: "reader", map: "researcher", score: "scorer", prep: "prep", review: "reviewer" };

const has = (...names: string[]) => names.some((n) => process.env[n]);
const local = process.env.NODE_ENV !== "production" ? memoryStore() : null;
function getStore(): Store | null {
  if (has("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL") && has("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN")) return Redis.fromEnv({ automaticDeserialization: false }) as unknown as Store;
  return local;
}
const no = (status: number, error: string) => Response.json({ error }, { status });
const STILL_WORKS = "The sample decks still open, and Ushmatherm works from start to finish.";
const dollars = (name: string, usual: number) => Number(process.env[name]) || usual;

const saved: Record<string, unknown> = savedSamples;
/** `SAVE_SAMPLES=1 npm run dev` asks the AI again and adds each answer to the file. */
const saving = local !== null && process.env.SAVE_SAMPLES === "1";
const SAVED_FILE = "lib/saved-samples.json";
// Reads and writes in one go, because three decks are read at the same time.
const keep = (key: string, data: unknown) => writeFileSync(SAVED_FILE, `${JSON.stringify({ ...JSON.parse(readFileSync(SAVED_FILE, "utf8")), [key]: data }, null, 1)}\n`);

export async function POST(request: Request) {
  const parsed = StepSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return no(400, "That request wasn’t in the right form.");
  const sample = request.headers.get("x-sample") === "1";
  const step = parsed.data;
  // Samples are read from their text alone. A picture could be swapped, and the answer is shared with other visitors.
  const input = sample && step.step === "read" ? { ...step, pictures: [] } : step;

  // These come with the app, so the samples work even with no AI credit.
  const savedKey = sampleKey(input);
  if (sample && !saving && saved[savedKey]) return Response.json({ data: saved[savedKey] });

  const store = getStore();
  if (!has("ANTHROPIC_API_KEY") || !store) return no(503, `Live AI isn’t switched on here yet. ${STILL_WORKS}`);
  const agent = AGENT[step.step];
  const version = `${modelOf(agent)}\0${INSTRUCTIONS[agent]}`;
  const saveAs = sampleKey(input, version);
  if (sample && !saving) {
    const cached = await store.get(saveAs).catch(() => null);
    if (typeof cached === "string") return Response.json({ data: JSON.parse(cached) });
  }

  const keys = spendKeys(request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local", process.env.ANTHROPIC_API_KEY!);
  const reserved = RESERVE[input.step];
  let real = 0;
  let finished = false;
  try {
    const room = await take(store, keys, reserved, { everyone: dollars("DAILY_LIMIT_USD", 0.75), visitor: dollars("VISITOR_LIMIT_USD", 0.5) });
    if (room !== "ok") return no(429, room === "visitor" ? `You’ve reached today’s AI limit for one visitor. It resets at midnight, India time. ${STILL_WORKS}` : `Today’s shared AI budget is used up. It resets at midnight, India time. ${STILL_WORKS}`);
  } catch {
    return no(503, "The spending limit couldn’t be checked, so nothing was sent to the AI.");
  }
  try {
    const client = new Anthropic({ timeout: 280_000, maxRetries: 1 });
    const spend = (d: number) => void (real += d);
    let ready = input;
    if (input.step === "map" && !input.known && input.sector !== "Other") {
      const key = mapKeyFor(input.sector, input.country, version);
      const shared = await store.get(key).catch(() => null);
      const known = typeof shared === "string" ? (JSON.parse(shared) as SectorMap) : await mapIndustry(client, input.sector, input.country, spend);
      if (shared === null) await store.set(key, JSON.stringify(known), { ex: MAP_DAYS }).catch(() => {});
      ready = { ...input, known };
    }
    const data = await runStep(client, ready, spend);
    finished = true;
    if (sample && saving) keep(savedKey, data);
    if (sample) await store.set(saveAs, JSON.stringify(data), { ex: SAMPLE_DAYS }).catch(() => {});
    // The real cost, so it can be checked from the browser's network tab.
    return Response.json({ data }, { headers: { "x-ai-cost": real.toFixed(4) } });
  } catch (error) {
    // Never log what was in the deck, only what went wrong.
    console.error(`${input.step} failed:`, error instanceof Anthropic.APIError ? `${error.name} ${error.status}` : error instanceof Error ? error.name : "unknown");
    if (error instanceof Anthropic.APIError && /credit balance/i.test(error.message)) return no(503, `This site’s AI account is out of credit, so it can’t read new decks for now. ${STILL_WORKS}`);
    if (error instanceof Anthropic.APIError && (error.status === 429 || error.status === 529)) return no(503, "The AI is busy. Try again in a minute.");
    return no(502, "The AI couldn’t finish this step.");
  } finally {
    // A request that broke halfway may still have cost something, so keep what was set aside.
    await settle(store, keys, reserved, finished ? real : Math.max(real, reserved)).catch(() => {});
  }
}
