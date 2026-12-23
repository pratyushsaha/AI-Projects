import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { investigate } from "../lib/agents";
import { loadData } from "../lib/load";
import { evidenceFor, reconcile } from "../lib/reconcile";
import { applyRules } from "../lib/rules";
import { findRecords, searchDocuments } from "../lib/tools";

const data = loadData();
const result = reconcile(data);
if (result.status !== "complete") throw new Error("incomplete");
const gap = result.gaps.find((g) => g.ref === "rfnd_NG1026a")!;

/** A client whose replies are scripted, so this never calls the API. */
function scripted(replies: object[][]) {
  const requests: any[] = [];
  const client = new Anthropic({
    apiKey: "test",
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)));
      const content = replies.length > 1 ? replies.shift()! : replies[0];
      const tool = content.some((b: any) => b.type === "tool_use");
      return Response.json({ id: `msg_${requests.length}`, type: "message", role: "assistant", model: "test", content, stop_reason: tool ? "tool_use" : "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } });
    },
  });
  return { client, requests };
}
let calls = 0;
const use = (name: string, input: object) => [{ type: "tool_use", id: `toolu_${++calls}`, name, input }];
const say = (value: object) => [{ type: "text", text: JSON.stringify(value) }];

const finding = { cause: "unrecorded_refund", confidence: "high", evidence_id: "E07", quote: "maine 850 wapas kar diye SamplePay dashboard se.", explanation: "Support refunded it." };
const draft = { subject: "Record a refund", body: "Please record ₹850.00." };
const check = { passes: true, problems: [] };

describe("the Investigator", () => {
  it("starts with no documents, chooses its look-ups, and hands on only what it opened", async () => {
    const { client, requests } = scripted([use("look_up_records", { reference: "rfnd_NG1026a" }), use("search_documents", { query: "NG-1026" }), use("open_document", { id: "E07" }), say(finding), say(draft), say(check)]);
    const usage = { input: 0, output: 0 };
    const investigation = await investigate(client, gap, data, usage);

    expect(investigation.lookups).toEqual([
      { tool: "records", query: "rfnd_NG1026a", documents: [], rows: 1 },
      { tool: "search", query: "NG-1026", documents: ["E07"] },
      { tool: "open", query: "E07", documents: ["E07"] },
    ]);
    expect(JSON.stringify(requests[0].messages)).not.toContain("wapas");
    expect(JSON.stringify(requests[3].messages)).toContain("wapas");
    expect(investigation.sent!.writer).toContain("E07");
    expect(investigation.sent!.writer).not.toContain("E01");
    expect(investigation.sent!.checker).toContain("E01");
    expect(usage).toEqual({ input: 60, output: 30 });
    expect(applyRules(gap, investigation, evidenceFor(gap, data.evidence)).decision).toBe("fix_books");
  });

  it("goes to a person if it cites a document it never opened", async () => {
    const { client } = scripted([use("search_documents", { query: "NG-1026" }), say(finding), say(draft), say(check)]);
    const ruling = applyRules(gap, await investigate(client, gap, data, { input: 0, output: 0 }), evidenceFor(gap, data.evidence));
    expect(ruling).toMatchObject({ decision: "person", reasons: ["The AI never opened the document it cites."] });
  });

  it("is stopped if it searches forever, and the gap goes to a person", async () => {
    const { client } = scripted([...Array.from({ length: 10 }, (_, i) => use("search_documents", { query: `NG-${i}` })), say(draft), say(check)]);
    const investigation = await investigate(client, gap, data, { input: 0, output: 0 });
    expect(investigation.finding.cause).toBe("unknown");
    expect(applyRules(gap, investigation, evidenceFor(gap, data.evidence)).decision).toBe("person");
  });
});

describe("its tools", () => {
  it("can reach the document that proves each cause", () => {
    for (const c of data.key.cases) {
      const g = result.gaps.find((x) => x.ref === c.gap)!;
      for (const e of evidenceFor(g, data.evidence)) {
        const query = e.source === "rate_card" ? "rate card" : g.refs.join(" ");
        expect(searchDocuments(data.evidence, query).map((f) => f.id), `${g.ref} should reach ${e.id}`).toContain(e.id);
      }
    }
  });
  it("shows titles in search results, never the text", () => expect(Object.keys(searchDocuments(data.evidence, "refund")[0])).toEqual(["id", "source", "date", "title"]));
  it("connects a refund to its order", () => expect(findRecords(data, "rfnd_NG1033a").gateway_report[0]).toMatchObject({ order: "NG-1033", amount: "₹3,250.00" }));
});
