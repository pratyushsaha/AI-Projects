"use client";

import { useMemo, useState } from "react";
import { choicesFor, CRASH, EVENTS, type Frame, invested, live, mixOf, MONTHS, RALLY } from "../../lib/life";
import { clamp, rupees, shortRupees } from "../../lib/money";
import { assess } from "../../lib/profile";
import { isUneven } from "../../lib/household";
import type { EventId, Player } from "../../lib/types";
import { Choices, Legend, MixBar, Nav, Title } from "../parts";
import type { Advisor } from "../use-advisor";

const pct = (n: number) => `${Math.round(n * 100)}%`;
function story(f: Frame, player: Player): { title: string; text: string } {
  const amount = shortRupees(f.amount);
  return {
    bonus: { title: `${isUneven(player.answers) ? "A great month" : "Your bonus is here"}: ${amount}`, text: "What would you like to do with it?" },
    overspend: { title: "A cousin’s wedding, gifts and new clothes", text: `You spent ${amount} more than usual this month. How do you cover it?` },
    rally: { title: `Shares have jumped ${pct(RALLY)}`, text: `Yours gained about ${amount}, and everyone is excited. What now?` },
    medical: { title: `A hospital bill of ${amount}`, text: "Everyone is fine now, but it has to be paid this week." },
    crash: { title: `Shares have fallen ${pct(CRASH)}`, text: `Yours lost about ${amount} in three months. What do you do?` },
  }[f.id];
}

const moved = (f: Frame) => f.after !== null && Math.abs(mixOf(f.after.holding).equity - mixOf(f.before.holding).equity) + Math.abs(mixOf(f.after.holding).debt - mixOf(f.before.holding).debt) > 0;

/** Two years with the portfolio. Each choice changes the money, and the mix answers. */
export default function LifeStage({ player, advisor, onChange, onNext, onBack }: { player: Player; advisor: Advisor; onChange: (change: Partial<Player>) => void; onNext: () => void; onBack: () => void }) {
  const run = useMemo(() => live(player), [player]);
  // How many events the player has seen through to the end.
  const [seen, setSeen] = useState(() => run.frames.filter((f) => f.after).length);
  const frame: Frame | undefined = run.frames[seen];
  const plan = run.plan;
  const state = frame ? (frame.after ?? frame.before) : run.end;
  const pick = (id: EventId, value: string) => onChange({ life: { ...player.life, [id]: value } });
  const again = () => { setSeen(0); onChange({ life: {} }); };
  const month = frame?.month ?? MONTHS;
  const now = assess(player).mix;

  return (
    <section className="life">
      <div className="track" aria-label={`Month ${month} of ${MONTHS}`}><i style={{ width: `${(month / MONTHS) * 100}%` }} />{EVENTS.map((e) => <u key={e.id} className={e.month <= month ? "on" : ""} style={{ left: `${(e.month / MONTHS) * 100}%` }} />)}<span>Month {month} of {MONTHS}</span></div>
      <div className="life-in">
        <div>
          {frame ? (
            <article key={`${frame.id}${Boolean(frame.after)}`} className={`note ${frame.id}`}>
              <Title>{frame.after ? "Here’s what changed" : story(frame, player).title}</Title>
              {frame.after ? (
                <><ul className="moves">{frame.moves.map((m) => <li key={m}>{m}.</li>)}</ul>{moved(frame) && <div className="shift"><small>Before</small><MixBar mix={mixOf(frame.before.holding)} label="Before" /><small>After</small><MixBar mix={mixOf(frame.after.holding)} label="After" /></div>}<Nav onNext={() => setSeen(seen + 1)} next="Carry on" /></>
              ) : (
                <><p className="lead">{story(frame, player).text}</p><Choices must topic={`life_${frame.id}`} labels={choicesFor(player, frame.id).map((c) => c.label)} picked={null} advisor={advisor} onPick={(option) => pick(frame.id, choicesFor(player, frame.id)[option!].value)} />{seen === 0 && <div className="foot"><button className="link" onClick={onBack}>Back to my portfolio</button></div>}</>
              )}
            </article>
          ) : (
            <article className="note">
              <Title>Two years, done</Title>
              {!run.frames.some((f) => f.id === "crash") ? <p className="lead">You held no shares yet, so the ups and downs passed you by.</p>
                : now.equity === plan.equity ? <p className="lead">You reacted the way your plan expected, so it stays as it is.</p>
                : <><p className="lead">{now.equity < plan.equity ? "The fall felt heavier than your games suggested, so your plan gets calmer." : "You stayed steadier than your games suggested, so your plan can hold a little more in shares."}</p><p>Shares go from <b>{plan.equity}%</b> to <b>{now.equity}%</b>.</p></>}
              <div className="nav"><button onClick={again}>Live it again</button><button className="primary" onClick={onNext}>See my summary</button></div>
            </article>
          )}
        </div>
        <aside className="box wallet" aria-live="polite">
          <p className="soft">Your investments</p><p className="figure">{shortRupees(invested(state))}</p>
          <small>Now</small><MixBar mix={mixOf(state.holding)} label="Now" />
          <small>Your plan</small><MixBar mix={plan} label="Your plan" />
          <Legend />
          <div className="safe"><span>Safety money</span><b>{rupees(Math.round(state.safety / 100) * 100)}</b><div className="bar tall"><i style={{ width: `${clamp((state.safety / Math.max(1, run.safetyTarget)) * 100)}%` }} /></div></div>
          {state.owed > 50 && <div className="owed"><span>Still to pay</span><b>{rupees(Math.round(state.owed / 100) * 100)}</b></div>}
          <details><summary>How rebalancing works</summary><p>When prices move, your mix drifts. New savings go to the part that has fallen behind. If any part is still more than 5 points off, a little of what grew is sold to buy what didn’t.</p></details>
        </aside>
      </div>
    </section>
  );
}
