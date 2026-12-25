/** Keeps a public page from running up a bill. Counts real cost, for everyone together and for each visitor. */
import { createHash, createHmac } from "node:crypto";

/** The three Redis calls used, so tests and local runs can stand in for it. */
export type Store = {
  eval(script: string, keys: string[], args: (string | number)[]): Promise<unknown>;
  get(key: string): Promise<unknown>;
  set(key: string, value: string, options: { ex: number }): Promise<unknown>;
};
export type Limits = { everyone: number; visitor: number };

const KEEP = 2 * 86_400;
/** Counted in hundredths of a cent, because Redis counts whole numbers. */
const units = (dollars: number) => Math.round(dollars * 10_000);
/** Set aside before a request, because its real cost is only known at the end. */
export const RESERVE = { read: 0.12, map: 0.12, score: 0.2, prep: 0.06, review: 0.25 } as const;

// One script, so visitors arriving together cannot slip past the limit.
const TAKE = `
local all = tonumber(redis.call('GET', KEYS[1]) or '0')
local own = tonumber(redis.call('GET', KEYS[2]) or '0')
if all + tonumber(ARGV[1]) > tonumber(ARGV[2]) then return 'everyone' end
if own + tonumber(ARGV[1]) > tonumber(ARGV[3]) then return 'visitor' end
redis.call('INCRBY', KEYS[1], ARGV[1]) redis.call('EXPIRE', KEYS[1], ARGV[4])
redis.call('INCRBY', KEYS[2], ARGV[1]) redis.call('EXPIRE', KEYS[2], ARGV[4])
return 'ok'`;
const SETTLE = `redis.call('INCRBY', KEYS[1], ARGV[1]) redis.call('INCRBY', KEYS[2], ARGV[1]) return 1`;

const day = (now: Date) => new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
/** The address is turned into a code that can't be read back, and is forgotten after two days. */
export const spendKeys = (ip: string, secret: string, now = new Date()) => [`deals:budget:${day(now)}`, `deals:budget:${day(now)}:${createHmac("sha256", secret).update(ip).digest("hex").slice(0, 24)}`];

export const take = async (store: Store, keys: string[], dollars: number, limits: Limits) => String(await store.eval(TAKE, keys, [units(dollars), units(limits.everyone), units(limits.visitor), KEEP])) as "ok" | "everyone" | "visitor";
/** Swaps the amount set aside for what the request really cost. */
export const settle = (store: Store, keys: string[], reserved: number, real: number) => store.eval(SETTLE, keys, [units(real) - units(reserved)]);

/** Answers for the made-up sample decks are kept, so visitors who try them cost nothing. Uploaded decks are never kept. */
export const sampleKey = (input: unknown, version = "") => `deals:sample:${createHash("sha256").update(`${version}\0${JSON.stringify(input)}`).digest("hex")}`;
export const SAMPLE_DAYS = 60 * 86_400;
/** Research about an industry holds nothing from any deck, so it is shared for a month. */
export const mapKeyFor = (sector: string, country: string, version: string) => `deals:industry:${createHash("sha256").update(`${version}\0${sector}\0${country.trim().toLowerCase()}`).digest("hex")}`;
export const MAP_DAYS = 30 * 86_400;

/** For `npm run dev` without Redis. Does the same sums in memory. */
export function memoryStore(): Store {
  const data = new Map<string, string>();
  const n = (k: string) => Number(data.get(k) ?? 0);
  return {
    async eval(script, keys, args) {
      const amount = Number(args[0]);
      if (script === TAKE) {
        if (n(keys[0]) + amount > Number(args[1])) return "everyone";
        if (n(keys[1]) + amount > Number(args[2])) return "visitor";
      }
      for (const k of keys) data.set(k, String(n(k) + amount));
      return "ok";
    },
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => data.set(k, v),
  };
}
