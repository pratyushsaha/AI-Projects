"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { duration, rupees } from "../../lib/money";
import { assess, level, goalChances, monthlyNeeded, oddsText, PUSH_BACKS, type PushBack, pushBack, questionnaireOnly, replay } from "../../lib/profile";
import { REASONS } from "../../lib/questions";
import type { StepInput } from "../../lib/steps";
import type { Mix, Player, Trace } from "../../lib/types";
import { asPushBack, type Kind } from "../../lib/steps";
import { EVENT_NAME } from "../board";
import type { Advice } from "../use-advisor";
import { SpendingProfile } from "./spending";
import Frontier from "./frontier";
import { Words } from "./words";
import WorthChart from "./worth-chart";

const PUSH_LIMIT = 2;

export default function Result({ player, ask, log, onReason, onChange, onAgain }: { player: Player; ask: (input: StepInput) => Promise<Advice>; log: (part: string, entry: Trace) => void; onReason: (i: number) => void; onChange: () => void; onAgain: () => void }) {
  const a = useMemo(() => assess(player), [player]);
  const lives = useMemo(() => replay(player), [player]);
  const waiting = a.mismatch && player.reason === null;
  const [question, setQuestion] = useState<Advice | null>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [pushes, setPushes] = useState<{ said: string; ask?: PushBack; mix?: Mix; advice: Advice | null }[]>([]);
  const did = useRef({ scored: false, mismatch: false, explained: false });

  useEffect(() => {
    if (!did.current.scored) {
      did.current.scored = true;
      log("Result", { by: "Code", text: `Said ${a.said}, did ${a.did.score}, can afford ${a.afford.score}, each out of 100.` });
      log("Result", { by: "Rule", text: a.mismatch ? "Words and actions are more than 20 points apart, so ask why before planning." : "Words and actions are within 20 points, so go straight to the plan." });
    }
    if (waiting && !did.current.mismatch) {
      did.current.mismatch = true;
      void ask({ step: "mismatch", player }).then(setQuestion);
    }
    if (!waiting && !did.current.explained) {
      did.current.explained = true;
      for (const rule of a.rules) log("Plan", { by: "Rule", text: rule.text });
      log("Plan", { by: "Code", text: `Set the long-term mix to ${a.mix.equity}% equity, ${a.mix.debt}% debt and ${a.mix.gold}% gold.` });
      void ask({ step: "explain", player }).then(setAdvice);
    }
  }, [a, ask, log, player, waiting]);

  const push = async (kind: PushBack) => {
    const p = pushBack(player, kind);
    log("Your push-back", { by: "Rule", text: p.rule });
    setPushes((list) => [...list, { said: PUSH_BACKS[kind], ask: kind, mix: p.mix, advice: null }]);
    const reply = await ask({ step: "pushback", player, ask: kind });
    setPushes((list) => list.map((x) => (x.ask === kind ? { ...x, advice: reply } : x)));
  };
  const pushWords = async (text: string) => {
    setPushes((list) => [...list, { said: text, advice: null }]);
    const reply = await ask({ step: "reply", player, text });
    // The AI only sorts the message. The rules decide what it changes, exactly as for the buttons.
    const kind = asPushBack(reply.kind);
    const decided = kind && pushBack(player, kind);
    log("Your push-back", { by: "Rule", text: decided ? decided.rule : KEPT[reply.kind ?? "question"] ?? "The plan stays the same." });
    setPushes((list) => list.map((x) => (x.advice === null ? { ...x, ask: kind ?? undefined, mix: decided?.mix, advice: reply } : x)));
  };

  const headline = !a.mismatch
    ? "Your words match your choices"
    : a.did.score < a.said ? "You sounded braver than you played" : "You played braver than you sounded";
  const mix = pushes.findLast((p) => p.mix)?.mix ?? a.mix;
  const odds = useMemo(() => goalChances(player, lives.plan, mix), [player, lives, mix]);
  const invested = a.goals.long;
  const needed = Math.round(monthlyNeeded(invested.target, invested.months, mix) / 100) * 100;
  const pushing = pushes.some((p) => !p.advice);

  return (
    <section className="stage result">
      <p className="step">Your result</p>
      <h1 tabIndex={-1}>{headline}</h1>
      <div className="three">
        <Score name="What you said" score={a.said} text={`${cap(level(a.said))} risk, from the cricket question and three like it`} />
        <Score name="What you did" score={a.did.score} rough text={`${cap(level(a.did.score))} risk, from three experiments and six decisions. The pale band is a reminder that short games are rough.`} />
        <Score name="What this household can afford" score={a.afford.score} text={`${cap(level(a.afford.score))}: ${a.afford.months.toFixed(1)} months of spending saved, and EMIs take ${Math.round(a.afford.emiShare * 100)}% of income`} />
      </div>
      <p className="patience">You also scored {a.did.patience} out of 100 for patience. It does not change the plan, because a mix should not depend on one short test.</p>

      {waiting ? (
        <div className="event" aria-live="polite">
          {question ? (
            <>
              <Says advice={question} />
              <div className="options">{REASONS.map((r, i) => <button key={r} onClick={() => { log("Result", { by: "Code", text: `Your explanation: “${r}.”` }); onReason(i); }}>{r}</button>)}</div>
            </>
          ) : <p className="note">Looking at where they differ</p>}
        </div>
      ) : (
        <>
          <div className="plan">
            <h2>The plan for this household</h2>
            <div aria-live="polite">{advice ? <Says advice={advice} /> : <p className="note">Writing the explanation</p>}</div>
            <ol className="todo">
              {a.emergencyGap > 0 && <li><b>Build the emergency fund first.</b> Save {rupees(a.emergencyGap)} more, to reach {a.emergencyMonths} months of spending. Today {rupees(a.afford.spare)} is left over each month, and bonuses and pay rises will speed it up.</li>}
              {a.extraSavings > 0 && <li><b>Put spare savings to work.</b> {rupees(a.extraSavings)} is more than the emergency fund needs, so it can go to the goals now.</li>}
              {a.strategy.bonusToLoan > 0 && <li><b>Bring the loan down.</b> It costs more than any mix is expected to earn, so half of each bonus goes to it.</li>}
              <li><b>Keep the {a.goals.short.name.toLowerCase()} money out of equity.</b> It needs about {rupees(Math.round(a.goals.short.target / a.goals.short.months / 100) * 100)} a month in debt funds and savings.</li>
              <li><b>Invest the rest for the long-term goal, {invested.name.toLowerCase()}.</b> The target needs about {rupees(needed)} a month at the assumed returns.{needed > a.afford.spare && odds.long.chance < 60 && ` This household has ${rupees(a.afford.spare)} left over today, so the goal depends on pay rises, or needs more time or a smaller target.`}</li>
            </ol>
            <h3>Chance of reaching each goal</h3>
            <div className="odds">
              {([[a.goals.short, odds.short], [a.goals.long, odds.long]] as const).map(([goal, o]) => (
                <div key={goal.name}>
                  <strong>{cap(oddsText(o.chance))}</strong>
                  <p><b>{goal.name}</b>, {rupees(goal.target)} in {duration(goal.months)}</p>
                  <p className="note">{o.chance < 60 ? `A budget of about ${rupees(Math.floor(o.likelyToday / 1000) * 1000)} in today's prices is safer. The plan reaches that in 3 of 4 tries.` : `In 3 of 4 tries, the plan reaches at least ${rupees(Math.floor(o.likely / 1000) * 1000)}.`}</p>
                </div>
              ))}
            </div>
            <p className="note">Each chance comes from trying the same monthly savings in 1,000 random markets. It includes the medical bill and the late pay from the game, but not a crash as bad as the one you played.</p>
            <MixBar mix={mix} />
            <h3>Why this mix</h3>
            <p>The curve shows the best expected return for each level of ups and downs. This is modern portfolio theory: mixing things that rise and fall at different times gives a smoother ride than any one alone. Your risk level decides how far along the curve you go.</p>
            <Frontier key={mix.equity} mix={mix} said={questionnaireOnly(player).long} />
            <p className="note">New money goes to whichever part has fallen behind. If the mix still drifts more than 5 points, sell a little to bring it back.</p>
          </div>

          <div className="push">
            <h2>Disagree?</h2>
            {pushes.map((p, i) => (
              <div key={i} className="exchange" aria-live="polite">
                <p className="you">{p.said}</p>
                {p.advice ? <Says advice={p.advice} /> : <p className="note">Checking the rules</p>}
              </div>
            ))}
            {pushes.length < PUSH_LIMIT ? (
              <>
              <Words key={pushes.length} label="Say it your way" example="My friend doubled his money in crypto, why can't I?" action="Send" busy={pushing || !advice} onSend={(t) => void pushWords(t)} />
              <p className="note">Or tap one of these. You have {PUSH_LIMIT - pushes.length} left.</p>
              <div className="options">
                {(Object.keys(PUSH_BACKS) as PushBack[]).filter((k) => !pushes.some((p) => p.ask === k)).map((k) => <button key={k} disabled={pushing || !advice} onClick={() => void push(k)}>{PUSH_BACKS[k]}</button>)}
              </div>
              </>
            ) : <p className="note">That is both of your push-backs for this play.</p>}
          </div>

          <div className="replay">
            <h2>What your decisions did</h2>
            <WorthChart yours={lives.yours} plan={lives.plan} />
            {lives.effects.length ? (
              <table>
                <caption>Each decision, compared with sticking to the plan in the same markets</caption>
                <tbody>{lives.effects.map((e) => <tr key={e.id}><th scope="row">{EVENT_NAME[e.id]}</th><td className={e.effect < 0 ? "down" : "up"}>{e.effect < 0 ? "Cost" : "Earned"} {rupees(Math.abs(e.effect))}</td></tr>)}</tbody>
              </table>
            ) : <p>You stuck to the plan at every stop, so there is nothing to compare.</p>}
            <p className="note">This is one made-up market. Luck matters: a choice that paid off here could cost you in another run, and the plan does not always win.</p>
          </div>
        </>
      )}

      {!waiting && (
        <>
          <SpendingProfile life={lives.yours} household={a.household} seed={player.seed} />
          <div className="lending">
            <h2>Could signals like these help lending?</h2>
            <p>Possibly. Many people have little structured data, such as a credit history or salary slips, so a lender knows little about them. Steady spending and calm choices could add useful signals.</p>
            <p>They need testing first. A lender would have to ask for consent, compare the signals with real repayments in a trial, and check that no group is treated unfairly. Until then, a safe use is to help people understand their own habits. Nothing here is used to judge credit.</p>
          </div>
          <div className="nav"><button className="primary" onClick={onChange}>Go back and change my answers</button><button onClick={onAgain}>Start again</button></div>
        </>
      )}
    </section>
  );
}

const KEPT: Partial<Record<Kind, string>> = {
  other_assets: "Only equity index, debt and gold funds are allowed, so the plan stays the same.",
  distress: "Showed a helpline and left the plan alone.",
  off_topic: "Not about the plan, so it got a fixed reply.",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Says({ advice }: { advice: Advice }) {
  return (
    <div className="says">
      <p>{advice.text}</p>
      <p className="why"><b className={`by ${advice.by}`}>{advice.by}</b> {advice.why}</p>
    </div>
  );
}

function Score({ name, score, text, rough }: { name: string; score: number; text: string; rough?: boolean }) {
  return (
    <div className="score">
      <h2>{name}</h2>
      <strong>{score}<small> of 100</small></strong>
      <div className="track">
        <i style={{ width: `${score}%` }} />
        {rough && <em style={{ left: `${Math.max(0, score - 12)}%`, right: `${Math.max(0, 88 - score)}%` }} />}
      </div>
      <p>{text}</p>
    </div>
  );
}

const PARTS = [["equity", "Broad equity index fund"], ["debt", "Debt index fund"], ["gold", "Gold fund"]] as const;
function MixBar({ mix }: { mix: Mix }) {
  return (
    <div className="mix">
      <h3>Long-term mix</h3>
      <div className="stack" aria-hidden="true">{PARTS.map(([k]) => mix[k] > 0 && <i key={k} className={k} style={{ flexGrow: mix[k] }} />)}</div>
      <ul>{PARTS.map(([k, label]) => <li key={k}><i className={k} />{label} <b>{mix[k]}%</b></li>)}</ul>
    </div>
  );
}
