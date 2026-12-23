"use client";

import type { Moment } from "../../lib/insights";
import type { Player } from "../../lib/types";
import Art, { type Drawing } from "../art";
import { InsightCard, Nav, Title, useReply, Waiting } from "../parts";
import type { Advisor } from "../use-advisor";

/** The end of a section: one thing noticed, and what happened behind the scenes for anyone curious. */
export default function Pause({ title, moment, player, advisor, art, next, behind, onNext, onBack }: { title: string; moment: Moment; player: Player; advisor: Advisor; art: Drawing; next: string; behind: React.ReactNode; onNext: () => void; onBack: () => void }) {
  const got = useReply(`${moment}${JSON.stringify([player.answers, player.money, player.safetyMonths, player.goals, player.grow])}`, () => advisor.notice(player, moment));
  return (
    <section className="ask">
      <div className="ask-body">
        <p className="soft">{title}</p>
        <Title>Here’s one thing we noticed</Title>
        {got ? <InsightCard insight={got.value[0]} player={player} moment={moment} by={got.by} /> : <Waiting />}
        <Nav onBack={onBack} onNext={onNext} next={next} />
        <details className="behind"><summary>Behind the scenes</summary>{behind}</details>
      </div>
      <Art of={art} />
    </section>
  );
}
