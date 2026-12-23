"use client";

import { useMemo, useRef } from "react";
import { type Insight, type Moment, plainInsights } from "../lib/insights";
import { type Heard, type Idea, plainIdeas, plainText, type ReadTopic, type Reply, type TextInput, unread } from "../lib/steps";
import type { Player } from "../lib/types";

type Answer = { live: boolean; playId?: string; data?: unknown };
export type By<T> = { value: T; by: "AI" | "Code" };

async function post(body: unknown): Promise<Answer> {
  try {
    const response = await fetch("/api/advisor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(29_000) });
    return response.ok ? ((await response.json()) as Answer) : { live: false };
  } catch {
    return { live: false };
  }
}

/** Asks the live AI, and falls back to answers worked out by code if it is off, used up, slow or breaks a rule. */
export function useAdvisor() {
  const play = useRef<Promise<Answer> | null>(null);
  // Coming back to a page shows the same words again, and does not use up another reply.
  const kept = useRef(new Map<string, unknown>());
  return useMemo(() => {
    const start = () => (play.current ??= post({ step: "start" }));
    const ask = async <T,>(body: object, fallback: () => T): Promise<By<T>> => {
      const key = JSON.stringify(body);
      if (kept.current.has(key)) return { value: kept.current.get(key) as T, by: "AI" };
      const { playId } = await start();
      const answer = playId ? await post({ ...body, playId }) : null;
      if (answer?.data) kept.current.set(key, answer.data);
      return answer?.data ? { value: answer.data as T, by: "AI" } : { value: fallback(), by: "Code" };
    };
    return {
      start,
      reset: () => { play.current = null; kept.current.clear(); },
      read: (topic: ReadTopic, typed: string) => ask<Heard>({ step: "read", topic, typed }, () => unread),
      ideas: (player: Player, replies: Reply[]) => ask<Idea[]>({ step: "goals", player, replies }, () => plainIdeas(player, replies)),
      notice: (player: Player, moment: Moment) => ask<Insight[]>({ step: "insight", player, moment }, () => plainInsights(player, moment)),
      write: (input: TextInput) => ask<string>(input, () => plainText(input)),
    };
  }, []);
}
export type Advisor = ReturnType<typeof useAdvisor>;
