import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type StepInput, runStep, StepSchema } from "../lib/agents";
import { cost, MODELS, modelOf } from "../lib/models";
import { memoryStore, sampleKey, settle, spendKeys, take } from "../lib/budget";
import savedSamples from "../lib/saved-samples.json";
import { map, reading } from "./make";

type Reply = { text?: unknown; pages?: string[]; stop?: string };
/** Stands in for the API: gives these replies in order and records what was asked. */
function fake(...replies: Reply[]) {
  const asked: any[] = [];
  const fetch = async (_: unknown, init?: RequestInit) => {
    asked.push(JSON.parse(String(init?.body)));
    const { text, pages, stop = "end_turn" } = replies[asked.length - 1];
    const content = [
      ...(pages ? [{ type: "web_search_tool_result", tool_use_id: "s", content: pages.map((url) => ({ type: "web_search_result", url, title: "", encrypted_content: "", page_age: null })) }] : []),
      ...(text === undefined ? [] : [{ type: "text", text: JSON.stringify(text), citations: null }]),
    ];
    return Response.json({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 100, server_tool_use: { web_search_requests: pages ? 1 : 0 } } });
  };
  return { asked, fetch, client: new Anthropic({ apiKey: "test", maxRetries: 0, fetch: fetch as typeof globalThis.fetch }) };
}
const good = { ...map, market_source: { name: "A", url: "https://a.example/x" }, policy_source: { name: "B", url: "https://www.b.example/" } };
const mapStep: StepInput = { step: "map", sector: "Energy and climate", country: "India", known: null, startups: [{ deal: "1", company: "Acme", what: "Steam" }] };
const comparable = (url: string) => ({ deal: "1", name: "R", what: "", source: { name: "R", url } });

describe("agents", () => {
  test("keeps a rival only if its link came from the search, and adds up the cost over a pause", async () => {
    const f = fake({ pages: ["https://a.example/x", "http://b.example"], stop: "pause_turn" }, { text: { map: good, comparables: [comparable("https://made-up.example"), comparable("https://a.example/x/")] } });
    let spent = 0;
    const out = (await runStep(f.client, mapStep, (d) => (spent += d))) as { comparables: unknown[] };
    expect(out.comparables).toHaveLength(1);
    expect(f.asked).toHaveLength(2);
    expect(spent).toBeCloseTo(2 * cost(MODELS.researcher, 1000, 100, 0) + 0.01, 6);
  });
  test("refuses research whose source it never saw", () => expect(runStep(fake({ pages: ["https://a.example/x"], text: { map: good, comparables: [] } }).client, mapStep, () => {})).rejects.toThrow());
  test("refuses an answer cut short", () => expect(runStep(fake({ text: {}, stop: "max_tokens" }).client, mapStep, () => {})).rejects.toThrow("max_tokens"));
  test("sends each slide's words and picture together", async () => {
    const f = fake({ text: reading() });
    await runStep(f.client, { step: "read", slides: ["One", ""], pictures: ["AAAA", "BBBB"] }, () => {});
    expect(f.asked[0].messages[0].content.map((b: { type: string }) => b.type)).toEqual(["text", "image", "text", "image"]);
  });
  test("turns away requests that would cost too much", () => expect(StepSchema.safeParse({ step: "read", slides: Array(31).fill("x"), pictures: [] }).success).toBe(false));
});

describe("models", () => {
  afterEach(() => vi.unstubAllEnvs());
  test("a setting changes one agent's model, and Haiku is sent no fallback", async () => {
    vi.stubEnv("READER_MODEL", "claude-haiku-5-5");
    expect([modelOf("reader"), modelOf("scorer")]).toEqual(["claude-haiku-5-5", MODELS.scorer]);
    const f = fake({ text: reading() }, { text: reading() });
    const read: StepInput = { step: "read", slides: ["One"], pictures: [] };
    await runStep(f.client, read, () => {});
    vi.stubEnv("READER_MODEL", "");
    await runStep(f.client, read, () => {});
    expect(f.asked.map((a) => [a.model, a.fallbacks])).toEqual([["claude-haiku-5-5", undefined], [MODELS.reader, "default"]]);
  });
  test("an unknown model counts at the highest price, and a long Haiku prompt costs five times as much", () => {
    expect(cost("claude-new-9", 1e6, 0, 0)).toBe(4);
    expect(cost("claude-haiku-5-5", 200_000, 0, 0)).toBeCloseTo(0.1);
  });
});

test("spending stops at each limit, and real cost replaces what was set aside", async () => {
  const store = memoryStore();
  const [a, b] = ["1.1.1.1", "2.2.2.2"].map((ip) => spendKeys(ip, "secret"));
  expect(a[1]).not.toContain("1.1.1.1");
  const limits = { everyone: 1, visitor: 0.6 };
  expect(await take(store, a, 0.5, limits)).toBe("ok");
  expect(await take(store, a, 0.5, limits)).toBe("visitor");
  expect(await take(store, b, 0.5, limits)).toBe("ok");
  expect(await take(store, b, 0.1, limits)).toBe("everyone");
  await settle(store, a, 0.5, 0.1);
  expect(await take(store, a, 0.4, limits)).toBe("ok");
});
test("a saved sample answer is replaced when the instructions change", () => expect(sampleKey({ a: 1 }, "v1")).not.toBe(sampleKey({ a: 1 }, "v2")));

describe("the route", () => {
  const send = async (body: unknown, headers: Record<string, string> = {}) => {
    const { POST } = await import("../app/api/agent/route");
    return POST(new Request("http://x/api/agent", { method: "POST", headers, body: JSON.stringify(body) }));
  };
  const read = { step: "read", slides: ["Acme makes steam"], pictures: ["AAAA"] };
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  test("says plainly when live AI is off, or the request is wrong", async () => {
    expect((await send({ step: "nonsense" })).status).toBe(400);
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await send(read)).status).toBe(503);
  });
  test("keeps the answer for a sample deck, but never for an uploaded one", async () => {
    const f = fake(...Array(3).fill({ text: reading() }));
    vi.stubGlobal("fetch", f.fetch);
    for (let i = 0; i < 2; i++) expect((await send(read, { "x-sample": "1" })).status).toBe(200);
    expect(f.asked).toHaveLength(1);
    expect(JSON.stringify(f.asked[0])).not.toContain("AAAA");
    for (let i = 0; i < 2; i++) await send(read);
    expect(f.asked).toHaveLength(3);
  });
  test("looks an industry up once for everyone, and sends nothing from a deck to do it", async () => {
    const pages = ["https://a.example/x", "https://b.example"];
    const found = { pages, text: { comparables: [] } };
    const f = fake({ pages, text: { map: good } }, found, found);
    vi.stubGlobal("fetch", f.fetch);
    for (const company of ["Acme", "Other co"]) expect(await (await send({ ...mapStep, startups: [{ deal: "1", company, what: "Steam" }] })).json()).toEqual({ data: { map: good, comparables: [] } });
    expect(f.asked).toHaveLength(3);
    expect(JSON.stringify(f.asked[0].messages)).not.toContain("Acme");
  });
  test("shows a saved sample answer with no key and no AI, but only for a sample", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.doMock("../lib/saved-samples.json", () => ({ default: { [sampleKey({ ...read, pictures: [] })]: { company: "Saved" } } }));
    expect(await (await send(read, { "x-sample": "1" })).json()).toEqual({ data: { company: "Saved" } });
    expect((await send(read)).status).toBe(503);
    vi.doUnmock("../lib/saved-samples.json");
  });
  test("comes with every sample answer: six decks, two industries, two rounds of scores, one call prep and one call", () => {
    const all = Object.values(savedSamples) as object[];
    const count = (field: string) => all.filter((a) => field in a).length;
    expect({ decks: count("is_pitch"), maps: count("map"), scores: count("startups"), prep: count("questions"), calls: count("emails") }).toEqual({ decks: 6, maps: 2, scores: 2, prep: 1, calls: 1 });
  });
  test("stops a visitor at their limit without calling the AI", async () => {
    vi.stubEnv("VISITOR_LIMIT_USD", "0.1");
    const f = fake();
    vi.stubGlobal("fetch", f.fetch);
    expect((await send(read)).status).toBe(429);
    expect(f.asked).toHaveLength(0);
  });
  test("says when the AI account itself has no credit left", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } }, { status: 400 }));
    expect(await (await send(read)).json()).toEqual({ error: "This site’s AI account is out of credit, so it can’t read new decks for now. The sample decks still open, and Ushmatherm works from start to finish." });
  });
  test("never puts deck text in the log", async () => {
    vi.stubGlobal("fetch", fake({ text: { wrong: "Acme makes steam" } }).fetch);
    expect((await send(read)).status).toBe(502);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("steam");
  });
});
