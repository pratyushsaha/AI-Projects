import Anthropic from "@anthropic-ai/sdk";
import { Redis } from "@upstash/redis";
import { z } from "zod";
import { findGoals, readFigures, readInsights, readTyped, readWish, writeText } from "../../../lib/advisor";
import { PROMPTS } from "../../../lib/chat";
import { spendCall, startPlay, type Store } from "../../../lib/limits";
import { FIGURE_TOPICS } from "../../../lib/spoken";
import { READ_TOPICS } from "../../../lib/steps";
import { PlayerSchema, Typed } from "../../../lib/types";

export const maxDuration = 30;

const playId = z.uuid();
const reply = z.strictObject({ option: z.number().int().min(0).max(3).nullable(), typed: Typed.optional() });
const Body = z.discriminatedUnion("step", [
  z.strictObject({ step: z.literal("start") }),
  z.strictObject({ step: z.literal("read"), playId, topic: z.enum(READ_TOPICS), typed: Typed }),
  z.strictObject({ step: z.literal("figures"), playId, topic: z.enum(FIGURE_TOPICS), typed: Typed }),
  z.strictObject({ step: z.literal("wish"), playId, typed: Typed }),
  z.strictObject({ step: z.literal("goals"), playId, player: PlayerSchema, replies: z.array(reply).length(PROMPTS.length) }),
  z.strictObject({ step: z.literal("insight"), playId, player: PlayerSchema, moment: z.enum(["month", "goals", "you"]) }),
  z.strictObject({ step: z.literal("portfolio"), playId, player: PlayerSchema }),
  z.strictObject({ step: z.literal("answer"), playId, player: PlayerSchema, about: z.enum(["mix", "chance", "this_month"]) }),
]);

const has = (...names: string[]) => names.some((n) => process.env[n]);
const ready = () => has("ANTHROPIC_API_KEY") && has("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL") && has("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN");
const off = (reason: string) => Response.json({ live: false, reason });

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 8_000) return new Response("Too large", { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  const body = parsed.data;
  if (!ready()) return off("Live AI is not switched on");

  try {
    const store = Redis.fromEnv() as unknown as Store;
    if (body.step === "start") {
      const id = await startPlay(store);
      return id ? Response.json({ live: true, playId: id }) : off("Today's live AI plays are used up");
    }
    if (!(await spendCall(store, body.playId))) return off("This play has used its AI replies");
    const client = new Anthropic({ timeout: 9_000, maxRetries: 1 });
    const { data, problem } =
      body.step === "read" ? await readTyped(client, body.topic, body.typed)
      : body.step === "figures" ? await readFigures(client, body.topic, body.typed)
      : body.step === "wish" ? await readWish(client, body.typed)
      : body.step === "goals" ? await findGoals(client, body.player, body.replies)
      : body.step === "insight" ? await readInsights(client, body.player, body.moment)
      : await writeText(client, body);
    return Response.json(data ? { live: true, data } : { live: true, rejected: problem });
  } catch (error) {
    // Never log what the visitor typed or chose, only what went wrong.
    console.error("advisor failed:", error instanceof Error ? error.name : "unknown error");
    return off("The AI could not be reached");
  }
}
