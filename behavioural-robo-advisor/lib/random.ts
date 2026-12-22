/** A small seeded generator, so the same seed always replays the same ten years. */
export function random(seed: number, salt: string): () => number {
  let a = seed >>> 0;
  for (const char of salt) a = Math.imul(a ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const normal = (next: () => number) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
export const pick = <T,>(next: () => number, list: readonly T[]): T => list[Math.floor(next() * list.length)];
