/** The three opening experiments. All money in them is pretend. */
import { clamp } from "./money";
import { random } from "./random";

/** 1. Bomb boxes: 100 boxes, one bomb. Based on the Bomb Risk Elicitation Task (Crosetto and Filippin, 2013). */
export const PER_BOX = 100;
export const bombAt = (seed: number) => 1 + Math.floor(random(seed, "bomb")() * 100);
export const bombPayout = (seed: number, boxes: number) => (boxes >= bombAt(seed) ? 0 : boxes * PER_BOX);

/** 2. Now or later: each choice moves the next offer, so five choices find the visitor's level out of 32. */
export const NOW = 10_000;
const later = (level: number) => NOW + level * 300;
export function patienceState(choices: readonly boolean[]) {
  let low = 0;
  let high = 32;
  for (const waited of choices) {
    const middle = (low + high) / 2;
    if (waited) high = middle;
    else low = middle;
  }
  return { offer: later((low + high) / 2), score: Math.round(((31 - low) / 31) * 100) };
}

/** 3. How often do you look: the same odds, seen every turn and then only every third turn. After Gneezy and Potters (1997). */
export const STAKE = 10_000;
export const UP = 0.2;
export const DOWN = -0.13;
export function turnResults(seed: number, round: "often" | "seldom"): number[] {
  const next = random(seed, round);
  return Array.from({ length: 6 }, () => (next() < 0.5 ? UP : DOWN));
}
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
export function nervesState(often: readonly number[], seldom: readonly number[]) {
  const watching = mean(often);
  const away = mean(seldom);
  return { watching: Math.round(watching), away: Math.round(away), average: Math.round((watching + away) / 2), steadiness: Math.round(clamp(100 - Math.max(0, away - watching) * 1.5)) };
}
