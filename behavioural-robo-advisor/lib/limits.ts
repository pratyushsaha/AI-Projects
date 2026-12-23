/** Keeps the public page from running up a bill. With no store connected, live AI stays off. */
import { randomUUID } from "node:crypto";

export const PLAYS_PER_DAY = 50;
/** One set of goal ideas, three sets of insights, two portfolio explanations and three answers, with room for about thirty typed answers. Code reads the plainest ones without a call. */
export const CALLS_PER_PLAY = 40;
const PLAY_SECONDS = 60 * 60;

/** The one Redis command used, so tests can stand in for it. */
export type Store = { eval(script: string, keys: string[], args: (string | number)[]): Promise<unknown> };

// Each script runs as one step, so visitors arriving together cannot slip past the limit.
const START = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 172800) end
if n > tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
return 1`;
const SPEND = `
if redis.call('EXISTS', KEYS[1]) == 0 then return 0 end
if redis.call('DECR', KEYS[1]) < 0 then return 0 end
return 1`;

const indianDay = (now: Date) => new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** Returns an id for a new live play, or null once today's plays are used up. */
export async function startPlay(store: Store, now = new Date()): Promise<string | null> {
  const id = randomUUID();
  const ok = await store.eval(START, [`robo:plays:${indianDay(now)}`, `robo:play:${id}`], [PLAYS_PER_DAY, CALLS_PER_PLAY, PLAY_SECONDS]);
  return Number(ok) === 1 ? id : null;
}
export async function spendCall(store: Store, playId: string): Promise<boolean> {
  return Number(await store.eval(SPEND, [`robo:play:${playId}`], [])) === 1;
}
