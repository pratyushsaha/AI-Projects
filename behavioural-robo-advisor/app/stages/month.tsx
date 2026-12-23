"use client";

import { useState } from "react";
import { guessMoney, moneyOf, PART_NAME, spendingOf, stepFor } from "../../lib/household";
import { clamp, roundTo, rupees } from "../../lib/money";
import { type Money, PARTS, type Player } from "../../lib/types";
import type { Figures } from "../../lib/spoken";
import { Amount, fromSlide, Nav, OwnFigures, Title, toSlide } from "../parts";
import type { Advisor } from "../use-advisor";

const LEAST = 10_000;
const MOST = 10_00_000;

/** The guessed month. Everything can be changed, and it always adds up. */
export default function Month({ player, advisor, onDone, onBack }: { player: Player; advisor: Advisor; onDone: (money: Money) => void; onBack: () => void }) {
  const [money, setMoney] = useState(() => moneyOf(player));
  // Once someone corrects a part of the split, a new income leaves their figures alone.
  const [edited, setEdited] = useState(player.money !== null);
  const step = stepFor(money.income);
  const spent = spendingOf(money);
  const left = money.income - spent;
  const biggest = Math.max(Math.abs(left), ...PARTS.map((p) => money.parts[p]), 1);
  const setIncome = (income: number) => setMoney(edited || income < 1_000 ? { ...money, income } : guessMoney(player.answers, income));
  const nudge = (part: (typeof PARTS)[number], by: number) => {
    setEdited(true);
    setMoney({ ...money, parts: { ...money.parts, [part]: clamp(roundTo(money.parts[part] + by, step), 0, 10_00_00_000) } });
  };
  /** Typed figures replace only what was mentioned. */
  const say = ({ income, savings, ...said }: Figures) => {
    const base = income === undefined ? money : edited ? { ...money, income } : guessMoney(player.answers, income);
    const parts = Object.fromEntries(PARTS.map((p) => [p, said[p] ?? base.parts[p]])) as Money["parts"];
    if (savings !== undefined || PARTS.some((p) => said[p] !== undefined)) setEdited(true);
    setMoney({ ...base, parts, savings: savings ?? base.savings });
  };
  return (
    <section className="page month">
      <div>
        <Title>Is this close to your month?</Title>
        <p className="soft">We guessed from our chat. Change anything that looks wrong.</p>
        <OwnFigures topic="month" label="Or tell us about your month in your own words" hint="60k salary, 15k rent, 2 lakh saved" advisor={advisor} onUse={say} />
        <div className="box">
          <label className="h2" htmlFor="income">Money coming in each month</label>
          <Amount id="income" value={money.income} onChange={setIncome} />
          <input type="range" aria-label="Money coming in each month" min={0} max={1000} value={toSlide(money.income, LEAST, MOST)} onChange={(e) => setIncome(fromSlide(Number(e.target.value), LEAST, MOST))} style={{ "--at": `${toSlide(money.income, LEAST, MOST) / 10}%` } as React.CSSProperties} />
          <div className="ends"><span>₹10,000</span><span>₹10 lakh or more</span></div>
        </div>
        <div className="box">
          <label className="h2" htmlFor="saved">Already saved or invested</label>
          <Amount id="saved" value={money.savings} onChange={(savings) => { setEdited(true); setMoney({ ...money, savings }); }} />
        </div>
      </div>
      <div className="box split">
        <h2>Where it goes</h2>
        <ul>
          {PARTS.map((p) => (
            <li key={p}>
              <span>{PART_NAME[p]}</span>
              <div className="bar"><i style={{ width: `${(money.parts[p] / biggest) * 100}%` }} /></div>
              <b>{money.parts[p] ? `about ${rupees(money.parts[p])}` : "None"}</b>
              <span className="pm"><button aria-label={`Less for ${PART_NAME[p]}`} disabled={!money.parts[p]} onClick={() => nudge(p, -step)}>−</button><button aria-label={`More for ${PART_NAME[p]}`} onClick={() => nudge(p, step)}>+</button></span>
            </li>
          ))}
          <li className={left < 0 ? "left over" : "left"} aria-live="polite"><span>{left < 0 ? "Over by" : "Left to save"}</span><div className="bar"><i style={{ width: `${(Math.abs(left) / biggest) * 100}%` }} /></div><b>about {rupees(Math.abs(left))}</b><span className="pm" /></li>
        </ul>
        <Nav onBack={onBack} onNext={() => onDone(money)} next="This looks right" off={money.income < 1_000} />
      </div>
    </section>
  );
}
