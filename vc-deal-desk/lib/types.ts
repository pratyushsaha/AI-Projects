/** Every shape the AI answers in, and what the browser saves. The schemas also check what the browser sends back to the server. */
import { z } from "zod";

export const SECTORS = ["Enterprise software and AI", "Energy and climate", "Industrial and robotics", "Semiconductors and electronics", "Space and defence", "Fintech", "Health and biotech", "Consumer", "Other"] as const;
export const STAGES = ["Pre-seed", "Seed", "Series A", "Series B or later"] as const;
export const CRITERIA = ["problem", "team", "pay", "moat", "policy", "risk", "money"] as const;
export const STATUSES = ["only_their_word", "overstated", "needs_proof", "understated", "backed_up"] as const;
export const OUTCOMES = ["ahead", "wait", "pass"] as const;
export type Sector = (typeof SECTORS)[number];
export type Stage = (typeof STAGES)[number];
export type Criterion = (typeof CRITERIA)[number];
export type Status = (typeof STATUSES)[number];
export type Outcome = (typeof OUTCOMES)[number];

const text = z.string();
const maybe = z.number().nullable();

export const ClaimSchema = z.object({
  id: text.describe("A, B, C and so on"),
  slide: z.number().int(),
  quote: text.describe("The whole claim, copied exactly from the slide's text, with its number and what the number counts"),
  status: z.enum(STATUSES),
  note: text,
  sum: z.object({ a: z.number(), b: z.number(), stated: z.number() }).nullable().describe("Two numbers on the slide that should multiply to a stated total, in single units of money"),
});
export const ReadingSchema = z.object({
  is_pitch: z.boolean(),
  company: text.nullable(),
  what: text.nullable(),
  sector: z.enum(SECTORS).nullable(),
  country: text.nullable(),
  stage: z.enum(STAGES).nullable(),
  sells_to: z.enum(["Businesses", "Consumers", "Governments"]).nullable(),
  ask: z.object({ amount: z.number(), unit: z.enum(["INR crore", "INR lakh", "USD million", "other"]), quote: text }).nullable(),
  contact_name: text.nullable(),
  contact_email: text.nullable(),
  money: z.object({ unit: text.describe("Such as INR crore"), revenue: maybe, revenue_last_year: maybe, ebitda: maybe, cash: maybe }).nullable(),
  claims: z.array(ClaimSchema),
  note_to_ai: text.nullable(),
});
export const SourceSchema = z.object({ name: text, url: text });
export const RivalSchema = z.object({ name: text, what: text, source: SourceSchema });
export const MapSchema = z.object({
  market: text,
  growth: text,
  market_source: SourceSchema,
  stance: z.enum(["Helps", "Mixed", "Slows"]),
  policy: text,
  policy_source: SourceSchema,
});
export const ComparableSchema = RivalSchema.extend({ deal: text.describe("The id of the startup it is compared with") });
export const MarkSchema = z.object({ score: z.number().int().nullable(), why: text, slide: z.number().int().nullable(), quote: text });
export const ScorecardSchema = z.object({
  scores: z.object({ problem: MarkSchema, team: MarkSchema, pay: MarkSchema, moat: MarkSchema, policy: MarkSchema, risk: MarkSchema, money: MarkSchema.nullable() }),
  for: text,
  against: text,
  question: text,
});
export const PrepSchema = z.object({ brief: text, questions: z.array(z.object({ ask: text, why: text, must: z.boolean() })) });
export const ReviewSchema = z.object({
  claims: z.array(z.object({ id: text, status: z.enum(STATUSES), note: text, said: text })),
  scores: z.array(z.object({ criterion: z.enum(CRITERIA), score: z.number().int(), why: text, quote: text })),
  so_what: text,
  emails: z.object({ ahead: text, wait: text, pass: text }),
});

export type Claim = z.infer<typeof ClaimSchema>;
export type Reading = z.infer<typeof ReadingSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type Rival = z.infer<typeof RivalSchema>;
export type Comparable = z.infer<typeof ComparableSchema>;
export type SectorMap = z.infer<typeof MapSchema>;
/** A null score means the deck does not say enough to judge. */
export type Mark = z.infer<typeof MarkSchema>;
export type Marks = Record<Criterion, Mark | null>;
export type Scorecard = z.infer<typeof ScorecardSchema>;
export type Prep = z.infer<typeof PrepSchema>;
export type Question = Prep["questions"][number];
export type Review = z.infer<typeof ReviewSchema> & { rivals: Rival[] };

export type Step = "reading" | "mapping" | "scoring" | "ready" | "failed";
/** One startup, as saved in the visitor's browser. Slide pictures are saved next to it. */
export type Deal = {
  id: string;
  file: string;
  sample: boolean;
  added: number;
  /** The text on each slide, in order. */
  slides: string[];
  step: Step;
  error: string | null;
  reading: Reading | null;
  comparable: Rival | null;
  card: Scorecard | null;
  prep: Prep | null;
  ticked: number[];
  ownQuestions: string;
  /** Local date and time, as a datetime-local input gives it. */
  callAt: string;
  transcript: string;
  review: Review | null;
  /** The associate's own score for the founders, after meeting them. */
  ownTeamScore: number | null;
  notes: string;
  outcome: Outcome | null;
  /** When the invite, or the last nudge, was opened to send. */
  invitedAt: number | null;
  /** The older deck from the same company that this one replaced. */
  previous: Deal | null;
  /** The associate said this is not the same company as another with its name. */
  separate: boolean;
};
