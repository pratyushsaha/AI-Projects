/** The three games. All money in them is pretend. */
import { clamp } from "./money";
import { random } from "./random";
import type { CrashMove } from "./types";

/** 1. Bomb boxes: 100 boxes, one bomb. Based on the Bomb Risk Elicitation Task (Crosetto and Filippin, 2013). */
export const PER_BOX = 100;
export const bombAt = (seed: number) => 1 + Math.floor(random(seed, "bomb")() * 100);
export const bombPayout = (seed: number, boxes: number) => (boxes >= bombAt(seed) ? 0 : boxes * PER_BOX);

/** 2. How often do you look: the same odds, seen every turn and then only every third turn. After Gneezy and Potters (1997). */
export const STAKE = 10_000;
export const UP = 0.2;
export const DOWN = -0.13;
export function turnResults(seed: number, round: "often" | "seldom"): number[] {
  const next = random(seed, round);
  return Array.from({ length: round === "often" ? 4 : 6 }, () => (next() < 0.5 ? UP : DOWN));
}
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
export function nervesState(often: readonly number[], seldom: readonly number[]) {
  const watching = mean(often);
  const away = mean(seldom);
  return { watching: Math.round(watching), away: Math.round(away), average: Math.round((watching + away) / 2), steadiness: Math.round(clamp(100 - Math.max(0, away - watching) * 1.5)) };
}

/** 3. The fall: ₹1,00,000 in shares drops in three steps. Written for this project. */
export const START = 1_00_000;
export const TOP_UP = 10_000;
/** The value of each ₹1 after each week. The game pauses at the three marked weeks. */
export const FALL_PATH = [1, 1.02, 1.01, 0.96, 0.92, 0.94, 0.86, 0.79, 0.81, 0.73, 0.66];
export const PAUSES = [4, 7, 10];
/** Shares recover or they don't. Neither ending changes the score. */
export const afterFall = (seed: number) => (random(seed, "fall")() < 0.6 ? [0.7, 0.76, 0.85, 0.93, 1.03] : [0.64, 0.67, 0.65, 0.69, 0.68]);
/** Selling early in a fall counts as less calm than selling late. */
export function calmIn(moves: readonly CrashMove[]) {
  const sold = moves.indexOf("sell");
  if (sold >= 0) return [5, 18, 32][sold];
  return Math.round(moves.reduce((sum, m) => sum + (m === "add" ? 95 : 72), 0) / moves.length);
}
/** What the money is worth at the end, for the chosen moves. */
export function fallResult(seed: number, moves: readonly CrashMove[]) {
  let units = START;
  let cash = 0;
  let put = START;
  moves.forEach((move, i) => {
    const price = FALL_PATH[PAUSES[i]];
    if (move === "sell") { cash += units * price; units = 0; }
    if (move === "add") { units += TOP_UP / price; put += TOP_UP; }
  });
  return { put, end: Math.round(cash + units * afterFall(seed).at(-1)!) };
}
