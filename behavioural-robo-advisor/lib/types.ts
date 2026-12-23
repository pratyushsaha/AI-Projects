import { z } from "zod";
import { optionsOf, TOPICS } from "./questions";

const Share = z.union([z.literal(0), z.literal(25), z.literal(50), z.literal(75), z.literal(100)]);
const option = z.number().int().min(0).max(3);
/** How far a visitor moved one of our estimates, in steps. */
const nudge = z.number().int().min(-4).max(4);

const Rupees = z.number().int().min(5_000).max(5_00_00_000).optional();
/** Exact figures a visitor gave in their own words, after the rules checked them. The words themselves are never kept.
 * `budget` is their own part of the cost. `price` is the full cost, when they did not say how much of it is theirs. */
export const DetailsSchema = z.strictObject({
  short: z.strictObject({ months: z.number().int().min(6).max(36).optional(), guests: z.number().int().min(20).max(2_000).optional(), share: z.number().int().min(5).max(100).optional(), budget: Rupees, price: Rupees }),
  long: z.strictObject({ budget: Rupees, price: Rupees }),
});
export type Details = z.infer<typeof DetailsSchema>;

/** Every choice a visitor can make. */
export const DecisionsSchema = z.strictObject({
  bonus: z.enum(["invest", "save", "prepay", "spend"]).optional(),
  tip: z.enum(["big", "small", "ignore"]).optional(),
  crash: z.enum(["sell", "pause", "hold", "buy"]).optional(),
  medical: z.enum(["cash", "sell", "loan"]).optional(),
  delay: z.enum(["cash", "sell", "card"]).optional(),
  boom: z.enum(["all_in", "leave", "rebalance"]).optional(),
});
const AnswerSchema = z.strictObject({ topic: z.enum(TOPICS), option }).refine((a) => a.option < optionsOf(a.topic).length, "No such option");
export const PlayerSchema = z.strictObject({
  seed: z.number().int().min(0).max(4294967295),
  boxes: z.number().int().min(0).max(100),
  patience: z.array(z.boolean()).length(5),
  often: z.array(Share).length(6),
  seldom: z.array(Share).length(2),
  answers: z.array(AnswerSchema).max(16).refine((a) => new Set(a.map((x) => x.topic)).size === a.length, "Each topic once"),
  nudges: z.strictObject({ income: nudge, short: nudge, long: nudge }),
  details: DetailsSchema.default({ short: {}, long: {} }),
  decisions: DecisionsSchema,
  reason: option.nullable(),
});

export type Player = z.infer<typeof PlayerSchema>;
export type Decisions = z.infer<typeof DecisionsSchema>;
export type EventId = keyof Decisions;
export type Answer = Player["answers"][number];
export type Mix = { equity: number; debt: number; gold: number };
export type Trace = { by: "AI" | "Code" | "Rule" | "Prewritten"; text: string };
