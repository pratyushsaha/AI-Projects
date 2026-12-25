/**
 * How the agent learns what the associate cares about. No AI: it is arithmetic on their own picks and passes,
 * so every change can be explained, undone or fixed by hand.
 */
import { counted, peersOf, type Scored, valueOf, type Weights } from "./rules";
import { CRITERIA, type Criterion } from "./types";

export type Choice = { deal: string; pick: boolean; /** The one thing that decided it, if they said. */ reason: Criterion | null };
export type Pins = Partial<Record<Criterion, number>>;
export type Step = { choice: Choice; before: Weights; after: Weights; moved: Criterion | null };

/** One choice only nudges the weights. */
const RATE = 0.5;
const REASON_PUSH = 0.6;
const FLOOR = 0.05;
const CEILING = 0.35;

const each = (f: (c: Criterion) => number) => Object.fromEntries(CRITERIA.map((c) => [c, f(c)])) as Weights;
export const EQUAL = each(() => 1 / CRITERIA.length);

const share = (w: Weights): Weights => {
  let out = w;
  // Clamping changes the total, so settle it over a few rounds.
  for (let i = 0; i < 20; i++) {
    const sum = CRITERIA.reduce((a, c) => a + out[c], 0);
    const last = out;
    out = each((c) => Math.min(CEILING, Math.max(FLOOR, last[c] / sum)));
  }
  return out;
};

/** Where a pick or pass points. Compared with the average peer, because that is what the associate chose over. */
export function signal(choice: Choice, all: Scored[]): Partial<Record<Criterion, number>> {
  if (choice.reason) return { [choice.reason]: REASON_PUSH };
  const s = all.find((x) => x.id === choice.deal);
  if (!s) return {};
  const peers = peersOf(s, all);
  if (peers.length === 0) return {};
  const out: Partial<Record<Criterion, number>> = {};
  for (const c of counted(s.reading.stage)) {
    // An unknown score says nothing about what the associate likes.
    const known = peers.filter((p) => p.marks[c]?.score != null);
    if (s.marks[c]?.score == null || known.length === 0) continue;
    const gap = (valueOf(s.marks, c) - known.reduce((a, p) => a + valueOf(p.marks, c), 0) / known.length) / 5;
    if (gap !== 0) out[c] = choice.pick ? gap : -gap;
  }
  return out;
}

/** Replays every choice from equal weights, so taking one out leaves no trace of it. */
export function learn(choices: Choice[], all: Scored[]): { weights: Weights; steps: Step[] } {
  let weights = EQUAL;
  const steps = choices.map((choice) => {
    const s = signal(choice, all);
    const before = weights;
    if (Object.keys(s).length) weights = share(each((c) => before[c] * Math.exp(RATE * (s[c] ?? 0))));
    const top = CRITERIA.reduce((a, c) => (Math.abs(weights[c] - before[c]) > Math.abs(weights[a] - before[a]) ? c : a), CRITERIA[0]);
    return { choice, before, after: weights, moved: Math.abs(weights[top] - before[top]) < 0.002 ? null : top };
  });
  return { weights, steps };
}

/** A weight set by hand stays put. The others share what is left. */
export function applyPins(w: Weights, pins: Pins): Weights {
  const pinned = CRITERIA.reduce((a, c) => a + (pins[c] ?? 0), 0);
  const free = CRITERIA.filter((c) => pins[c] === undefined).reduce((a, c) => a + w[c], 0);
  if (free === 0 || pinned >= 1) return pinned === 0 ? w : each((c) => (pins[c] ?? 0) / pinned);
  return each((c) => pins[c] ?? (w[c] / free) * (1 - pinned));
}
