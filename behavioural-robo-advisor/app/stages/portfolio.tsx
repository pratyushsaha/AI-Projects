"use client";

import { useMemo, useState } from "react";
import { clamp, rupees, shortRupees } from "../../lib/money";
import { mixFor, nextTo } from "../../lib/portfolio";
import { assess, oddsFor, oddsText, thisMonth } from "../../lib/profile";
import type { Mix, Player } from "../../lib/types";
import { Nav, OwnChoice, PARTS_OF_MIX, Title, useReply, Waiting, Who } from "../parts";
import type { Advisor } from "../use-advisor";
import Frontier from "./frontier";
import { thisYear } from "./goals";

const HOLDS = { equity: "An index fund that owns many big companies", debt: "Bank deposits and safe bond funds", gold: "A gold fund, which often moves differently" };
export function Donut({ mix, size = 260 }: { mix: Mix; size?: number }) {
  const R = 84;
  const round = 2 * Math.PI * R;
  let at = 0;
  return (
    <svg className="donut" width={size} height={size} viewBox="0 0 220 220" role="img" aria-label={PARTS_OF_MIX.map(([k, n]) => `${n} ${mix[k]}%`).join(", ")}>
      {PARTS_OF_MIX.map(([k]) => { const from = at; at += mix[k]; return mix[k] > 0 && <circle key={k} className={k} cx="110" cy="110" r={R} strokeDasharray={`${Math.max(0, (mix[k] / 100) * round - (mix[k] < 100 ? 3 : 0))} ${round}`} strokeDashoffset={-(from / 100) * round} transform="rotate(-90 110 110)" />; })}
      <text x="110" y="112" textAnchor="middle" className="n">{mix.equity}%</text><text x="110" y="136" textAnchor="middle">in shares</text>
    </svg>
  );
}
/** How far each answer moves the risk level, in the order of `DIAL`. */
const DIAL_BY = [-25, -10, 0, 10];
const TABS = [["mix", "Your mix"], ["why", "Why this mix"], ["goals", "Your chances"]] as const;

export default function Portfolio({ player, advisor, onChange, onNext, onBack }: { player: Player; advisor: Advisor; onChange: (change: Partial<Player>) => void; onNext: () => void; onBack: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("mix");
  // The portfolio before "Life happens". Later reactions are shown there and in the summary.
  const now = useMemo(() => ({ ...player, life: {} }), [player]);
  const a = useMemo(() => assess(now), [now]);
  const odds = useMemo(() => oddsFor(now, a), [now, a]);
  const lines = thisMonth(a);
  const goalsKey = JSON.stringify([now.goals, now.money, now.trust, now.useLatest, now.games, now.say, now.fall, now.safetyMonths, now.grow, now.dial === null]);
  return (
    <section className="page portfolio">
      <Title>Here’s a mix that suits you</Title>
      <div className="tabs" role="tablist">{TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
      {tab === "mix" && (
        <div className="grid2">
          <div className="box whole"><Donut mix={a.mix} />
            <ul className="holds">{PARTS_OF_MIX.map(([k, n]) => <li key={k} className={k}><b>{n}<span>{a.mix[k]}%</span></b><small>{HOLDS[k]}</small></li>)}</ul></div>
          <div className="box"><h2>{a.spare > 0 ? `This month’s ${rupees(a.spare)}` : "This month"}</h2>
            {lines.length ? <ul className="lines">{lines.map((l) => <li key={l.id}><span>{l.name}</span><b>{rupees(l.amount)}</b></li>)}</ul> : <p>Nothing is left over yet. The plan starts when there is some room in your month.</p>}
            {a.safetyGap > 0 && a.spare > 0 && <p className="soft">{a.fullAfter && a.fullAfter <= 36 ? `Your safety money is full in about ${a.fullAfter} ${a.fullAfter === 1 ? "month" : "months"}. Then more goes to the rest.` : "Safety money comes first, and it will take a while to fill."}</p>}
          </div>
          <div className="box wide"><div className="dial"><label className="h2" htmlFor="dial">Want it calmer or bolder?</label><input id="dial" type="range" min={0} max={a.afford.score} value={Math.min(a.final, a.afford.score)} style={{ "--at": `${a.afford.score ? (a.final / a.afford.score) * 100 : 0}%` } as React.CSSProperties} onChange={(e) => onChange({ dial: Number(e.target.value) })} /><div className="ends"><span>Calmer</span><span>The most you can afford to risk</span></div>
            <OwnChoice topic="dial" advisor={advisor} onPick={(option) => option !== 2 && onChange({ dial: option === 4 ? a.afford.score : clamp(a.final + DIAL_BY[option!], 0, a.afford.score) })} /></div>
            <p>In a bad year, ₹1,00,000 could become about <b>{rupees(1_00_000 - nextTo(a.mix).here.bad)}</b>. In a typical one, <b>{rupees(1_00_000 + nextTo(a.mix).here.typical)}</b>.</p>
            {player.dial !== null && <button className="link" onClick={() => onChange({ dial: null })}>Back to our suggestion</button>}</div>
        </div>
      )}
      {tab === "why" && <Why key={goalsKey} id={goalsKey} player={now} mix={a.mix} advisor={advisor} />}
      {tab === "goals" && (
        <div className="cards">
          {odds.map((o) => (
            <article key={o.pot.id} className="box goal"><small>{o.pot.goal ? `By ${thisYear() + o.pot.years}` : `In ${o.pot.years} years`}</small><h2>{o.pot.name}</h2>
              {o.pot.goal ? <><p className="figure">{oddsText(o.chance)}</p><p>chance of reaching it</p><p className="soft">{o.high === o.low ? "" : `${oddsText(o.low)} for the low end of your budget, ${oddsText(o.high)} for the high end.`}</p></> : <><p className="figure">{o.likely ? shortRupees(o.likely) : "Not yet"}</p><p>or more in 3 of 4 markets</p><p className="soft">You would have put in {shortRupees(o.put)}.</p></>}
              <div className="mini">{PARTS_OF_MIX.map(([k]) => <i key={k} className={k} style={{ flexGrow: o.pot.mix[k] }} />)}</div><p className="soft">{o.pot.mix.equity ? `${o.pot.mix.equity}% in shares` : "No shares, because it’s needed soon"}</p></article>
          ))}
          <p className="soft">From 1,000 made-up markets, if you save a little more each year as your pay rises. These are odds, not promises.</p>
        </div>
      )}
      <Nav onBack={onBack} onNext={onNext} next="Now, let life happen" />
    </section>
  );
}

function Why({ id, player, mix, advisor }: { id: string; player: Player; mix: Mix; advisor: Advisor }) {
  const got = useReply(id, () => advisor.write({ step: "portfolio", player }));
  const a = assess(player);
  return (
    <div className="grid2 why">
      <div className="box">{got ? <><p className="lead">{got.value}</p><Who by={got.by} /></> : <Waiting />}
        <ul className="limits"><li className={a.binding === "said" ? "on" : ""}><span>What you said</span><Bar n={a.said} /></li><li className={a.binding === "did" ? "on" : ""}><span>How you played</span><Bar n={a.did.score} /></li><li className={a.binding === "afford" ? "on" : ""}><span>What you can afford to risk</span><Bar n={a.afford.score} /></li></ul>
        <p className="soft">Your plan never goes above what you can afford. Money needed soon stays out of shares.</p></div>
      <div className="box"><h2>Every mix is a trade</h2><Frontier mix={mix} said={mixFor(a.said, 30)} /></div>
    </div>
  );
}
const Bar = ({ n }: { n: number }) => <div className="bar" role="img" aria-label={`${n} out of 100`}><i style={{ width: `${n}%` }} /></div>;
