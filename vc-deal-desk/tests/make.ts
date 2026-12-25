import type { Deal, Mark, Marks, Reading, Scorecard, SectorMap, Stage } from "../lib/types";
import { CRITERIA } from "../lib/types";
import { groupOf, type Scored } from "../lib/rules";

export const reading = (over: Partial<Reading> = {}): Reading => ({ is_pitch: true, company: "Acme", what: "Makes steam", sector: "Energy and climate", country: "India", stage: "Seed", sells_to: "Businesses", ask: { amount: 12, unit: "INR crore", quote: "₹12 crore" }, contact_name: "Raghav Solanki", contact_email: "r@acme.example", money: null, claims: [], note_to_ai: null, ...over });
export const mark = (score: number | null, quote = "", slide: number | null = null): Mark => ({ score, why: "Because.", slide, quote });
export const allMarks = (score: number | null, over: Partial<Marks> = {}): Marks => ({ ...(Object.fromEntries(CRITERIA.map((c) => [c, mark(score)])) as Marks), ...over });
export const deal = (over: Partial<Deal> = {}): Deal => ({ id: "a", file: "acme.pdf", sample: false, added: 0, slides: ["Steam for factories, without coal", "We have 40 paying customers"], step: "ready", error: null, reading: reading(), comparable: null, card: { scores: allMarks(3) as Scorecard["scores"], for: "", against: "", question: "" }, prep: null, ticked: [], ownQuestions: "", callAt: "", transcript: "", review: null, ownTeamScore: null, notes: "", outcome: null, invitedAt: null, previous: null, separate: false, ...over });
export const map: SectorMap = { market: "", growth: "", market_source: { name: "", url: "" }, stance: "Helps", policy: "", policy_source: { name: "", url: "" } };
export const scored = (id: string, marks: Marks, stage: Stage = "Seed", sector: Reading["sector"] = "Energy and climate"): Scored => {
  const r = reading({ company: id, stage, sector });
  return { id, name: id, deal: deal({ id, reading: r }), reading: r, group: groupOf(r), marks };
};
