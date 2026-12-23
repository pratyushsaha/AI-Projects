"use client";

import { useCallback, useRef } from "react";
import { type Insight, type Moment, plainInsights } from "../lib/insights";
import { prewritten, type StepInput, type StepOutput } from "../lib/steps";
import type { Player } from "../lib/types";

export type Advice = StepOutput & { by: "AI" | "Prewritten"; rejected?: string; reason?: string };
type Answer = { live: boolean; reason?: string; playId?: string; rejected?: string; output?: StepOutput; insights?: Insight[] };
export type Noticed = { insights: Insight[]; by: "AI" | "Prewritten"; rejected?: string; reason?: string };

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
  /** Personal insights from the AI, or from rules if it is not available. */
  const notice = useCallback(
    async (player: Player, moment: Moment): Promise<Noticed> => {
      const { playId, reason } = await start();
      const answer: Answer = playId ? await post({ step: "insight", moment, player, playId }) : { live: false, reason };
      if (answer.insights?.length) return { insights: answer.insights, by: "AI", rejected: answer.rejected };
      return { insights: plainInsights(player, moment), by: "Prewritten", rejected: answer.rejected, reason: answer.reason };
    },
    [start],
  );
  return { start, ask, notice, reset };
}
