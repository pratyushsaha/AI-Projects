"use client";

import { useCallback, useRef } from "react";
import { byKeywords, type Heard, settle, type Which } from "../lib/listen";
import { prewritten, type StepInput, type StepOutput } from "../lib/steps";

export type Advice = StepOutput & { by: "AI" | "Prewritten"; rejected?: string; reason?: string };
type Answer = { live: boolean; reason?: string; playId?: string; rejected?: string; output?: StepOutput; heard?: Heard | null };
export type Listened = { heard: Heard | null; by: "AI" | "Code"; rejected?: string; reason?: string };

async function post(body: unknown): Promise<Answer> {
  try {
    const response = await fetch("/api/advisor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(16_000) });
    return response.ok ? ((await response.json()) as Answer) : { live: false, reason: "The AI could not be reached" };
  } catch {
    return { live: false, reason: "The AI could not be reached" };
  }
}

/** Asks the live AI, and falls back to prewritten text if it is off, used up, slow or breaks a rule. */
export function useAdvisor() {
  const play = useRef<Promise<Answer> | null>(null);

  const start = useCallback(() => {
    play.current ??= post({ step: "start" });
    return play.current;
  }, []);
  const reset = useCallback(() => {
    play.current = null;
  }, []);
  const ask = useCallback(
    async (input: StepInput): Promise<Advice> => {
      const { playId, reason } = await start();
      if (!playId) return { ...prewritten(input), by: "Prewritten", reason };
      const answer = await post({ ...input, playId });
      if (answer.output) return { ...answer.output, by: "AI" };
      return { ...prewritten(input), by: "Prewritten", rejected: answer.rejected, reason: answer.reason };
    },
    [start],
  );
  /** Reads a goal in the visitor's own words, or matches keywords if the AI is not available. */
  const listen = useCallback(
    async (which: Which, text: string): Promise<Listened> => {
      const { playId, reason } = await start();
      const answer: Answer = playId ? await post({ step: "goal", which, text, playId }) : { live: false, reason };
      if (answer.heard !== undefined) return { heard: answer.heard, by: "AI" };
      return { heard: settle(which, byKeywords(which, text)), by: "Code", rejected: answer.rejected, reason: answer.reason };
    },
    [start],
  );
  return { start, ask, listen, reset };
}
