/** The five AI agents. Runs on the server only. Each one makes a single request with a fixed answer format. */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { canFallBack, cost, modelOf } from "./models";
import { type AiAgent, MAPPER, NEWS, PREP, READER, REVIEWER, SCORER } from "./prompts";
import { ComparableSchema, CRITERIA, MapSchema, MarkSchema, PrepSchema, ReadingSchema, RivalSchema, ReviewSchema, ScorecardSchema, SECTORS, type SectorMap } from "./types";

/** A search can pause. Resume it a few times, then give up. */
const MAX_TURNS = 5;

// What the browser may send. The limits keep one request from costing much.
const words = (max: number) => z.string().max(max);
const Slides = z.array(words(8_000)).min(1).max(30);
const Reading = ReadingSchema;
const id = words(60);
export const StepSchema = z.discriminatedUnion("step", [
  z.object({ step: z.literal("read"), slides: Slides, /** JPEG, base64, one for each slide. */ pictures: z.array(words(500_000)).max(30) }),
  z.object({ step: z.literal("map"), sector: z.enum(SECTORS), country: words(60), known: MapSchema.nullable(), startups: z.array(z.object({ deal: id, company: words(200), what: words(400) })).min(1).max(12) }),
  z.object({
    step: z.literal("score"),
    research: MapSchema,
    startups: z.array(z.object({ deal: id, reading: Reading, slides: Slides, comparable: RivalSchema.nullable(), worked_out: z.record(z.string(), z.union([z.string(), z.number()]).nullable()).nullable() })).min(1).max(6),
    scored_earlier: z.array(z.object({ company: words(200), what: words(400), scores: z.partialRecord(z.enum(CRITERIA), MarkSchema.nullable()) })).max(12),
  }),
  z.object({ step: z.literal("prep"), reading: Reading, slides: Slides, scorecard: ScorecardSchema }),
  z.object({ step: z.literal("review"), reading: Reading, scorecard: ScorecardSchema, comparable: RivalSchema.nullable(), transcript: words(80_000).min(1) }),
]);
export type StepInput = z.infer<typeof StepSchema>;

export type Spend = (dollars: number) => void;
const sameUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/[/#?]+$/, "");

/** Sends one request. Returns the answer, and a test for whether a link was really among its search results. */
async function ask<S extends z.ZodType>(client: Anthropic, spend: Spend, agent: AiAgent, system: string, content: string | Anthropic.Beta.BetaContentBlockParam[], schema: S, options: { searches?: number; effort?: "low" | "medium" } = {}) {
  const { searches = 0, effort = "medium" } = options;
  const model = modelOf(agent);
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content }];
  const pages = new Set<string>();
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await client.beta.messages.create({
      model,
      max_tokens: 16_000,
      ...(canFallBack(model) ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : {}),
      system,
      messages,
      // Direct calls only, so every page the AI saw is in the reply and its links can be checked.
      ...(searches ? { tools: [{ type: "web_search_20260318" as const, name: "web_search" as const, max_uses: searches, allowed_callers: ["direct" as const] }] } : {}),
      output_config: { effort, format: zodOutputFormat(schema) },
    });
    const u = response.usage;
    const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    spend(cost(model, input, u.output_tokens, u.server_tool_use?.web_search_requests ?? 0));
    for (const block of response.content) if (block.type === "web_search_tool_result" && Array.isArray(block.content)) for (const r of block.content) pages.add(sameUrl(r.url));
    if (response.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: response.content as Anthropic.Beta.BetaContentBlockParam[] });
      continue;
    }
    const last = response.content.findLast((b) => b.type === "text")?.text;
    if (response.stop_reason !== "end_turn" || !last) throw new Error(`No usable answer: ${response.stop_reason}`);
    return { answer: schema.parse(JSON.parse(last)) as z.infer<S>, found: (s: { url: string }) => pages.has(sameUrl(s.url)) };
  }
  throw new Error("Still searching after the last turn");
}
/** Maps an industry from its name alone. Nothing from a deck goes in, so the answer can be shared between visitors. */
export async function mapIndustry(client: Anthropic, sector: string, country: string, spend: Spend): Promise<SectorMap> {
  const { answer, found } = await ask(client, spend, "researcher", MAPPER, json({ industry: sector, country, already_mapped: null, startups: [] }), z.object({ map: MapSchema }), { searches: 4 });
  if (!found(answer.map.market_source) || !found(answer.map.policy_source)) throw new Error("A source was not a page the search returned");
  return answer.map;
}
const json = (value: unknown) => JSON.stringify(value, null, 1);

export async function runStep(client: Anthropic, input: StepInput, spend: Spend): Promise<unknown> {
  switch (input.step) {
    case "read": {
      const content = input.slides.flatMap((text, i): Anthropic.Beta.BetaContentBlockParam[] => [
        { type: "text", text: `Slide ${i + 1}\n${text || "(no text layer)"}` },
        ...(input.pictures[i] ? [{ type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: input.pictures[i] } }] : []),
      ]);
      return (await ask(client, spend, "reader", READER, content, ReadingSchema)).answer;
    }
    case "map": {
      const { sector, country, known, startups } = input;
      const { answer, found } = await ask(client, spend, "researcher", MAPPER, json({ industry: sector === "Other" ? "Work it out from the startup" : sector, country, already_mapped: known, startups }), z.object({ ...(known ? {} : { map: MapSchema }), comparables: z.array(ComparableSchema) }), { searches: known ? 3 : 5 });
      const fresh = (answer as { map?: SectorMap }).map ?? null;
      if (fresh && (!found(fresh.market_source) || !found(fresh.policy_source))) throw new Error("A source was not a page the search returned");
      return { map: known ?? fresh, comparables: answer.comparables.filter((c) => found(c.source)) };
    }
    case "score": {
      const { answer } = await ask(client, spend, "scorer", SCORER, json({ research: input.research, startups: input.startups, scored_earlier: input.scored_earlier }), z.object({ startups: z.array(ScorecardSchema.extend({ deal: z.string() })) }));
      const missing = input.startups.filter((s) => !answer.startups.some((a) => a.deal === s.deal));
      if (missing.length) throw new Error("The Scorer left a startup out");
      return answer;
    }
    case "prep":
      return (await ask(client, spend, "prep", PREP, json({ reading: input.reading, slides: input.slides, scorecard: input.scorecard }), PrepSchema)).answer;
    case "review": {
      const { reading, scorecard, comparable, transcript } = input;
      const news = await ask(client, spend, "researcher", NEWS, json({ company: reading.company, what: reading.what, industry: reading.sector, country: reading.country, already_known: comparable }), z.object({ rivals: z.array(RivalSchema) }), { searches: 4 });
      const rivals = news.answer.rivals.filter((r) => news.found(r.source));
      const { answer } = await ask(client, spend, "reviewer", REVIEWER, json({ claims: reading.claims, scores_before: scorecard.scores, rivals_and_news: rivals, transcript }), ReviewSchema);
      return { ...answer, rivals };
    }
  }
}
