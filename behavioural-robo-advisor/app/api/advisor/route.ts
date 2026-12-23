import Anthropic from "@anthropic-ai/sdk";
import { Redis } from "@upstash/redis";
import { z } from "zod";
import { askAdvisor, readGoal } from "../../../lib/advisor";
import { spendCall, startPlay, type Store } from "../../../lib/limits";
import { MOST_WORDS } from "../../../lib/listen";
import { allowedTopics } from "../../../lib/questions";
import { PlayerSchema } from "../../../lib/types";

export const maxDuration = 30;

const playId = z.uuid();
const words = z.string().trim().min(3).max(MOST_WORDS);
const Body = z.discriminatedUnion("step", [
  z.strictObject({ step: z.literal("start") }),
  z.strictObject({ step: z.enum(["question", "mismatch", "explain"]), playId, player: PlayerSchema }),
  z.strictObject({ step: z.literal("pushback"), playId, player: PlayerSchema, ask: z.enum(["all_equity", "ignore_game", "sooner", "less_risk"]) }),
  z.strictObject({ step: z.literal("reply"), playId, player: PlayerSchema, text: words }),
  z.strictObject({ step: z.literal("goal"), playId, which: z.enum(["short", "long"]), text: words }),
]);

const has = (...names: string[]) => names.some((n) => process.env[n]);
const ready = () => has("ANTHROPIC_API_KEY") && has("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL") && has("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN");
const off = (reason: string) => Response.json({ live: false, reason });

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 4_000) return new Response("Too large", { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  const body = parsed.data;
  if (body.step === "question" && allowedTopics(body.player.answers.map((a) => a.topic)).length === 0) return new Response("Bad request", { status: 400 });
  if (!ready()) return off("Live AI is not switched on");

  try {
    const store = Redis.fromEnv() as unknown as Store;
    if (body.step === "start") {
      const id = await startPlay(store);
      return id ? Response.json({ live: true, playId: id }) : off("Today's live AI plays are used up");
    }
    if (!(await spendCall(store, body.playId))) return off("This play has used its AI replies");
    const client = new Anthropic({ timeout: 12_000, maxRetries: 0 });
    if (body.step === "goal") {
      const { proposal, heard, problem } = await readGoal(client, body.which, body.text);
      return Response.json(proposal ? { live: true, heard } : { live: true, rejected: problem });
    }
    const { reply } = await askAdvisor(client, body);
    if (!reply.ok) return Response.json({ live: true, rejected: reply.reason });
    return Response.json({ live: true, output: { text: reply.text, why: reply.why, topic: reply.topic, kind: reply.kind } });
  } catch (error) {
    // Never log the visitor's choices or words, only what went wrong.
    console.error("advisor failed:", error instanceof Error ? error.name : "unknown error");
    return off("The AI could not be reached");
  }
}
