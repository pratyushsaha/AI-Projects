"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rupees } from "../../lib/money";
import { assess, questionnaireOnly } from "../../lib/profile";
import { EVENTS, type Month, MONTHS, simulate } from "../../lib/simulate";
import { habitsAfter, splitSpending } from "../../lib/spending";
import type { Decisions, Player, Trace } from "../../lib/types";
import Board from "../board";
import { SpendingMonth } from "./spending";
import { MonthBar } from "./estimates";
import { eventCard } from "./events";

const SPEED = 110;

export default function Life({ player, onDecide, log, onDone }: { player: Player; onDecide: (d: Decisions) => void; log: (part: string, entry: Trace) => void; onDone: () => void }) {
  const { household, goals } = useMemo(() => assess(player), [player]);
  const strategy = useMemo(() => questionnaireOnly(player), [player]);
  const life = useMemo(() => simulate(household, goals, strategy, player.decisions, player.seed), [household, goals, strategy, player.decisions, player.seed]);
  const splits = useMemo(() => splitSpending(life.months, player.seed), [life, player.seed]);
  const last = life.months.length - 1;
  // Coming back to this page picks up where the game stopped.
  const back = Object.keys(player.decisions).length > 0;
  const [started, setStarted] = useState(back);
  const [shown, setShown] = useState(back ? last : -1);
  const logged = useRef(back ? last : -1);
  const card = useRef<HTMLHeadingElement>(null);
  const paused = started && shown >= last;

  useEffect(() => {
    if (!started || shown >= last) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(last);
      return;
    }
    const timer = setTimeout(() => setShown((n) => n + 1), SPEED);
    return () => clearTimeout(timer);
  }, [started, shown, last]);
  useEffect(() => {
    for (let m = logged.current + 1; m <= shown; m++) {
      const when = `Year ${Math.floor(m / 12) + 1}, month ${(m % 12) + 1}`;
      for (const note of life.months[m]?.notes ?? []) {
        if (note === "Rebalanced") log("Ten years", { by: "Rule", text: `${when}: the mix had drifted more than 5 points, so it was rebalanced.` });
        else if (/^Had to|cleared|goal date|hot tip/.test(note)) log("Ten years", { by: "Code", text: `${when}: ${note.charAt(0).toLowerCase()}${note.slice(1)}.` });
      }
      if (m === 11 || m === 35 || m === 119) {
        const h = habitsAfter(splits.slice(0, m + 1));
        log("Ten years", { by: "Code", text: `After ${m + 1} months of spending: ${Math.round(h.flexible)}% is flexible, give or take ${h.margin!.toFixed(1)} points.` });
      }
      logged.current = m;
    }
  }, [shown, life, log, splits]);
  useEffect(() => {
    if (!paused) return;
    card.current?.focus({ preventScroll: true });
    card.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [paused]);

  const now = life.months[Math.max(0, Math.min(shown, last))];
  const event = paused && life.waitingFor ? eventCard(life.waitingFor, household, life) : null;
  const over = paused && !life.waitingFor;
  const month = Math.max(0, shown);

  return (
    <section className="stage life">
      <div className="board-side">
        <Board month={shown} next={paused ? life.waitingFor : null} />
        <p className="note">Snakes mark shocks and ladders mark windfalls. Your token only moves forward, but your money can go either way.</p>
        {shown >= 0 && <SpendingMonth split={splits[Math.min(shown, last)]} habits={habitsAfter(splits.slice(0, shown + 1))} decisions={Object.keys(player.decisions).length} />}
      </div>
      <div className="life-side">
        <p className="step">Ten years, one square a month</p>
        <h1 tabIndex={-1}>{started ? `Year ${Math.floor(month / 12) + 1}, month ${(month % 12) + 1}` : "Ready for ten years of this life?"}</h1>

        {started ? (
          <>
            <Bar name={goals.short.name} value={now.short} target={goals.short.target} due={shown >= goals.short.months ? "used in year " + goals.short.months / 12 : `in ${goals.short.months / 12} years`} />
            <Bar name={goals.long.name} value={now.long} target={goals.long.target} due="in 10 years" />
            <dl className="figures">
              <div><dt>In savings</dt><dd>{rupees(now.cash)}</dd></div>
              <div><dt>Loans still owed</dt><dd>{rupees(now.debts)}</dd></div>
            </dl>
            <Sum month={now} />
          </>
        ) : (
          <>
            <MonthBar income={household.income} spending={household.expenses} loans={household.emi} />
            <dl className="figures">
              <div><dt>Already saved, separate from the month above</dt><dd>{rupees(household.savings)}</dd></div>
              <div><dt>{goals.short.name}, in {goals.short.months / 12} years</dt><dd>{rupees(goals.short.target)}</dd></div>
              <div><dt>{goals.long.name}, in 10 years</dt><dd>{rupees(goals.long.target)}</dd></div>
            </dl>
            <p>These are estimates from your answers. You start with the mix a questionnaire alone would give you: <b>{strategy.long.equity}% equity, {strategy.long.debt}% debt, {strategy.long.gold}% gold</b>. The game stops six times for you to decide.</p>
            <button className="primary" onClick={() => { log("Ten years", { by: "Code", text: `Started with ${strategy.long.equity}% equity, based only on your answers.` }); setStarted(true); }}>Start year 1</button>
          </>
        )}

        {event && (
          <div className="event">
            <h2 ref={card} tabIndex={-1}>{event.title}</h2>
            <p>{event.text}</p>
            <div className="options">
              {event.choices.map((c) => (
                <button key={c.id} onClick={() => { log("Ten years", { by: "Code", text: `Year ${Math.floor((last + 1) / 12) + 1}: you ${c.done}.` }); onDecide({ ...player.decisions, [c.event]: c.id }); }}>{c.label}</button>
              ))}
            </div>
          </div>
        )}
        {started && !paused && <p className="note">Next stop: year {Math.floor((EVENTS.find((e) => e.month > shown)?.month ?? MONTHS - 1) / 12) + 1}</p>}
        {over && (
          <div className="event">
            <h2 ref={card} tabIndex={-1}>Ten years are up</h2>
            <p>Now see whether what you said matches what you did.</p>
            <button className="primary" onClick={onDone}>See my result</button>
          </div>
        )}
      </div>
    </section>
  );
}

/** This month's money. The first figure always equals the other three together. */
function Sum({ month }: { month: Month }) {
  const [income, spending, loans] = [month.income, month.spending, month.loans].map(Math.round);
  // Worked out from the rounded figures, so what is on screen adds up to the rupee.
  const left = income - spending - loans;
  return (
    <p className="this-month">
      <span>{rupees(income)}<small>came in</small></span> = <span>{rupees(spending)}<small>spent</small></span> + <span>{rupees(loans)}<small>to loans</small></span> {left < 0 ? "−" : "+"} <span>{rupees(Math.abs(left))}<small>{left < 0 ? "taken from savings" : "left to save"}</small></span>
    </p>
  );
}

function Bar({ name, value, target, due }: { name: string; value: number; target: number; due: string }) {
  const share = Math.min(100, (value / target) * 100);
  return (
    <div className="goal">
      <p><b>{name}</b> <span>{rupees(value)} of {rupees(target)}, {due}</span></p>
      <div className="track" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share)}><i style={{ width: `${share}%` }} /></div>
    </div>
  );
}
