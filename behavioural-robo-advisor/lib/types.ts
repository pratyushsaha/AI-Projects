import { z } from "zod";
import { optionsOf, TOPICS } from "./chat";

const Share = z.union([z.literal(0), z.literal(25), z.literal(50), z.literal(75), z.literal(100)]);
const option = z.number().int().min(0).max(3);
const amount = z.number().int().min(0).max(10_00_00_000);
/** Typed text is short, and only ever treated as an answer. */
export const Typed = z.string().trim().min(1).max(140);

/** `option` is null when a typed answer did not fit any choice. Nothing is concluded from those. */
const AnswerSchema = z.strictObject({ topic: z.enum(TOPICS), option: z.number().int().min(0).max(8).nullable(), typed: Typed.optional(), heard: z.string().max(140).optional() })
  .refine((a) => a.option === null || a.option < optionsOf(a.topic).length, "No such option");

export const PARTS = ["home", "food", "travel", "bills", "fun", "emi"] as const;
export const MoneySchema = z.strictObject({ income: amount.min(1_000), parts: z.strictObject({ home: amount, food: amount, travel: amount, bills: amount, fun: amount, emi: amount }), savings: amount });

export const KINDS = ["wedding", "vehicle", "trip", "studies", "business", "home", "child", "freedom", "other"] as const;
/** `low` and `high` are the full cost at today's prices. `share` is the percentage the player saves for. */
export const GoalSchema = z.strictObject({ kind: z.enum(KINDS), name: z.string().trim().min(1).max(40), low: amount, high: amount, share: z.number().int().min(5).max(100), years: z.number().int().min(1).max(30) }).refine((g) => g.low <= g.high, "The range is the wrong way round");
/** For people who want their money to grow, with no goal to name. */
const GrowSchema = z.strictObject({ years: z.number().int().min(1).max(30), monthly: amount });

const CoinSchema = z.strictObject({ often: z.array(Share).length(4), seldom: z.array(Share).length(2) });
export const LifeSchema = z.strictObject({
  bonus: z.enum(["plan", "safety", "treat", "loan"]).optional(),
  overspend: z.enum(["safety", "skip", "card", "cut"]).optional(),
  rally: z.enum(["rebalance", "leave", "more"]).optional(),
  medical: z.enum(["safety", "sell", "loan"]).optional(),
  crash: z.enum(["keep", "wait", "sell", "buy"]).optional(),
});

/** Everything the player has told us or done. The page builds it up, and every score is worked out from it. */
export const PlayerSchema = z.strictObject({
  seed: z.number().int().min(0).max(4294967295),
  answers: z.array(AnswerSchema).max(TOPICS.length).refine((a) => new Set(a.map((x) => x.topic)).size === a.length, "Each topic once"),
  /** Null until the player has seen our guess. */
  money: MoneySchema.nullable(),
  safetyMonths: z.number().int().min(1).max(24).nullable(),
  goals: z.array(GoalSchema).max(3),
  grow: GrowSchema.nullable(),
  say: option.nullable(),
  fall: option.nullable(),
  /** Every try at each game, first to last. */
  games: z.strictObject({ boxes: z.array(z.number().int().min(0).max(100)).max(9), coins: z.array(CoinSchema).max(9), crash: z.array(z.array(z.enum(["sell", "hold", "add"])).min(1).max(3)).max(9) }),
  /** Which try counts. The first one shows instinct best, because people learn the trick. */
  useLatest: z.boolean(),
  /** Asked only when words and games disagree. */
  trust: z.enum(["said", "did", "between"]).nullable(),
  /** A risk level the player picked for themselves, never above what they can afford. */
  dial: z.number().int().min(0).max(100).nullable(),
  life: LifeSchema,
});

export type Player = z.infer<typeof PlayerSchema>;
export type Answer = Player["answers"][number];
export type Money = z.infer<typeof MoneySchema>;
export type Part = (typeof PARTS)[number];
export type Kind = (typeof KINDS)[number];
export type Goal = z.infer<typeof GoalSchema>;
export type Grow = z.infer<typeof GrowSchema>;
export type Life = z.infer<typeof LifeSchema>;
export type EventId = keyof Life;
export type CrashMove = "sell" | "hold" | "add";
export type Mix = { equity: number; debt: number; gold: number };

export const newPlayer = (seed: number): Player => ({ seed, answers: [], money: null, safetyMonths: null, goals: [], grow: null, say: null, fall: null, games: { boxes: [], coins: [], crash: [] }, useLatest: false, trust: null, dial: null, life: {} });
