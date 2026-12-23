"use client";

import { useState } from "react";
import { PROMPTS } from "../../lib/chat";
import { estimateGoal, GOALS, targetsOf } from "../../lib/goals";
import { clamp, roundTo, rupees, shortRupees } from "../../lib/money";
import { assess, goalNeeds } from "../../lib/profile";
import type { FigureTopic } from "../../lib/spoken";
import { type Idea, type Reply, type Wish, wishInWords, withFigures } from "../../lib/steps";
import type { Goal, Grow, Kind, Player } from "../../lib/types";
import Art from "../art";
import { Amount, Choices, fromSlide, Nav, Own, OwnChoice, OwnFigures, range, Title, toSlide, Waiting, Who } from "../parts";
import type { Advisor, By } from "../use-advisor";

export const thisYear = () => new Date().getFullYear();
const yearsText = (n: number) => (n === 1 ? "1 year" : `${n} years`);

/** For a goal in the player's own words, wherever goals are chosen. */
function OwnGoal({ advisor, onWish, wide, label }: { advisor: Advisor; onWish: (wish: Wish) => void; wide?: boolean; label?: string }) {
  return <Own wide={wide} label={label} hint="2 saal mein bike leni hai" yes="Yes, go on" read={async (typed) => {
    const wish = await advisor.wish(typed);
    return wish ? { line: wishInWords(wish), use: () => onWish(wish) } : { line: "We can’t read typed answers just now, so please tap the closest one." };
  }} />;
}

export function Entry({ advisor, onPick, onWish, onBack }: { advisor: Advisor; onWish: (wish: Wish) => void; onPick: (way: "known" | "rough" | "grow") => void; onBack: () => void }) {
  return (
    <section className="ask">
      <div className="ask-body">
        <Title>So, what brings you here?</Title>
        <div className="choices">
          <button className="option" onClick={() => onPick("known")}>I have something in mind to save for</button>
          <button className="option" onClick={() => onPick("rough")}>I have a rough idea, but it isn’t clear yet</button>
          <button className="option" onClick={() => onPick("grow")}>I just want my money to grow</button>
          <OwnGoal wide advisor={advisor} onWish={onWish} />
        </div>
        <div className="foot"><button className="link" onClick={onBack}>Back</button></div>
      </div>
      <Art of="road" />
    </section>
  );
}

/** Two light questions for people without a goal in mind. */
export function Prompt({ index, advisor, onAnswer, onSkip, onBack }: { index: 0 | 1; advisor: Advisor; onAnswer: (reply: Reply) => void; onSkip: () => void; onBack: () => void }) {
  const p = PROMPTS[index];
  return (
    <section className="ask">
      <div className="ask-body">
        <Title>{p.ask}</Title>
        <Choices topic={index ? "prompt_1" : "prompt_0"} labels={p.options.map((o) => o.label)} hint={index ? "Mummy papa ki health" : "Pehle gaadi loonga"} picked={null} advisor={advisor} onPick={(option, words) => onAnswer(words ? { option, typed: words.typed } : { option })} />
        <div className="foot"><button className="link" onClick={onBack}>Back</button><button className="link" onClick={onSkip}>Skip, just grow my money</button></div>
      </div>
      <Art of={index ? "rain" : "gift"} />
    </section>
  );
}

/** Suggested goals to take, change later, or leave. */
export function Ideas({ player, advisor, ideas, onWish, onTake, onNone, onBack }: { player: Player; advisor: Advisor; onWish: (wish: Wish) => void; ideas: By<Idea[]> | null; onTake: (goals: Goal[]) => void; onNone: () => void; onBack: () => void }) {
  const [on, setOn] = useState<number[]>([]);
  const goals = ideas?.value.map((i) => estimateGoal(player, i.kind, [], undefined, i.name)) ?? [];
  return (
    <section className="page">
      <Title>{ideas ? "Could any of these be yours?" : "Let’s see what could fit you"}</Title>
      {!ideas ? <Waiting /> : (
        <>
          <p className="soft">Take what feels right. You can change the cost and the date next.</p>
          <div className="ideas">
            {ideas.value.map((idea, i) => (
              <button key={idea.kind} className={on.includes(i) ? "idea on" : "idea"} aria-pressed={on.includes(i)} onClick={() => setOn(on.includes(i) ? on.filter((x) => x !== i) : [...on, i])}>
                <b>{idea.name}</b><span>{idea.why}</span><span className="cost">{range(goals[i].low, goals[i].high)}<small>at today’s prices, by {thisYear() + goals[i].years}</small></span><i>{on.includes(i) ? "Added" : "Add this"}</i>
              </button>
            ))}
          </div>
          <Who by={ideas.by} />
          <OwnGoal advisor={advisor} onWish={onWish} label="Something else? Type your own" />
          <div className="nav"><button onClick={onBack}>Back</button><button onClick={onNone}>None of these, just grow my money</button><button className="primary" disabled={!on.length} onClick={() => onTake([...on].sort().map((i) => goals[i]))}>Go on</button></div>
        </>
      )}
    </section>
  );
}

const NEAR: Kind[] = ["wedding", "vehicle", "trip", "studies", "business", "other"];
const FAR: Kind[] = ["home", "child", "business", "freedom", "other"];
export function Pick({ player, advisor, onPick, onWish, onBack }: { player: Player; advisor: Advisor; onWish: (wish: Wish) => void; onPick: (kind: Kind) => void; onBack: () => void }) {
  const far = player.goals.length > 0;
  return (
    <section className="page">
      <Title>{far ? "What would you most like to have in ten years?" : "What’s the next big thing you’re saving for?"}</Title>
      <div className="kinds">{(far ? FAR : NEAR).map((k) => <button key={k} onClick={() => onPick(k)}><b>{GOALS[k].name}</b><span>{GOALS[k].hint}</span></button>)}</div>
      <OwnGoal advisor={advisor} onWish={onWish} />
      {!far && <p className="soft">Saving for a home or a child’s education? <button className="link" onClick={() => onPick("home")}>A home</button> or <button className="link" onClick={() => onPick("child")}>education</button></p>}
      <div className="foot"><button className="link" onClick={onBack}>Back</button></div>
    </section>
  );
}

const LOW = 10_000;
const HIGH = 5_00_00_000;
export type Draft = { goal: Goal; /** Null for a new goal. */ index: number | null; stage: "budget" | "estimate" | "adjust" };
/** What, how much, by when. */
export function Build({ player, advisor, draft, onChange, onSave, onBack }: { player: Player; advisor: Advisor; draft: Draft; onChange: (draft: Draft) => void; onSave: (goal: Goal) => void; onBack: () => void }) {
  const { goal, stage } = draft;
  const info = GOALS[goal.kind];
  const [picks, setPicks] = useState<(number | null)[]>([]);
  const [name, setName] = useState(goal.kind === "other" && goal.name === info.name ? "" : goal.name);
  const set = (change: Partial<Goal>) => onChange({ ...draft, goal: { ...goal, ...change } });

  const called = goal.kind === "other" ? name.trim() || goal.name : goal.name;
  /** Any of these boxes can take the cost, the share and the date together. */
  const say = (topic: FigureTopic, hint: string) => <OwnFigures topic={topic} hint={hint} advisor={advisor} onUse={(f) => onChange({ ...draft, stage: "adjust", goal: withFigures({ ...goal, name: called }, f) })} />;

  if (stage === "budget") return (
    <section className="page narrow">
      <Title>{goal.kind === "other" ? "What are you saving for?" : goal.name}</Title>
      {goal.kind === "other" && <div className="field"><label htmlFor="name">Call it anything you like</label><input id="name" autoFocus maxLength={40} value={name} placeholder="A piano, a farm, a gap year" onChange={(e) => setName(e.target.value)} /></div>}
      <h2>Do you have a budget in mind?</h2>
      <div className="choices">
        {([["Yes, roughly", "adjust"], ["No, help me estimate it", "estimate"]] as const).map(([label, to]) => <button key={to} className="option" disabled={goal.kind === "other" && !name.trim()} onClick={() => onChange({ ...draft, stage: to, goal: { ...goal, name: called } })}>{label}</button>)}
      </div>
      {say("cost", "20 se 25 lakh, aadha main dunga")}
      <div className="foot"><button className="link" onClick={onBack}>Back</button></div>
    </section>
  );
  if (stage === "estimate") return (
    <section className="page narrow">
      <Title>{goal.name}</Title>
      {info.asks.map((q, i) => <fieldset key={q.ask}><legend>{q.ask}</legend><div className="chips">{q.options.map((o, n) => <button key={o} className={picks[i] === n ? "on" : ""} aria-pressed={picks[i] === n} onClick={() => setPicks(Object.assign([...picks], { [i]: n }))}>{o}</button>)}{picks[i] === null && <span className="on">A typical size</span>}</div><OwnChoice topic={`size_${goal.kind}_${i}`} hint={i ? "Abhi pakka nahi hai" : "Zyada bada nahi, normal sa"} advisor={advisor} unclear="We’ll use a typical size for this one." onPick={(option) => setPicks((all) => Object.assign([...all], { [i]: option }))} /></fieldset>)}
      <Nav onBack={onBack} next="See the estimate" off={info.asks.some((_, i) => picks[i] === undefined)} onNext={() => { const made = estimateGoal(player, goal.kind, picks.map((p) => p ?? undefined), goal.share, goal.name); onChange({ ...draft, stage: "adjust", goal: { ...made, years: goal.years } }); }} />
    </section>
  );

  const { today, middle } = targetsOf(goal);
  const { spare } = assess(player);
  const need = goalNeeds(player, goal);
  const share = goal.share;
  const slide = (which: "low" | "high") => (e: React.ChangeEvent<HTMLInputElement>) => { const n = fromSlide(Number(e.target.value), LOW, HIGH); set(which === "low" ? { low: Math.min(n, goal.high) } : { high: Math.max(n, goal.low) }); };
  const [a, b] = [toSlide(goal.low, LOW, HIGH), toSlide(goal.high, LOW, HIGH)];
  return (
    <section className="page build">
      <div>
        <Title>{goal.name}</Title>
        <div className="box">
          <h2>What would it cost today?</h2>
          <div className="pair"><label>From<Amount id="low" value={goal.low} onChange={(low) => set({ low })} /></label><label>To<Amount id="high" value={goal.high} onChange={(high) => set({ high })} /></label></div>
          <div className="two-ends" style={{ "--a": `${a / 10}%`, "--b": `${b / 10}%` } as React.CSSProperties}><input type="range" aria-label="Lowest cost" min={0} max={1000} value={a} onChange={slide("low")} /><input type="range" aria-label="Highest cost" min={0} max={1000} value={b} onChange={slide("high")} /></div>
          <details><summary>Where does this come from?</summary><p>{info.source.text} {info.source.url && <a href={info.source.url} target="_blank" rel="noreferrer">See the source</a>}</p></details>
          {say("cost", "20 se 25 lakh")}
        </div>
        <div className="box"><h2>{info.shareAsk}</h2><div className="chips">{info.shares.map((s) => <button key={s} className={share === s ? "on" : ""} aria-pressed={share === s} onClick={() => set({ share: s })}>{s === 100 ? "All of it" : s === 50 ? "Half" : `${s}%`}</button>)}{!info.shares.includes(share) && <button className="on" aria-pressed>{share}%</button>}</div>{say("share", "Aadha main dunga, baaki papa")}</div>
        <div className="box row"><h2>By when?</h2><span className="stepper on"><button aria-label="A year earlier" disabled={goal.years <= 1} onClick={() => set({ years: goal.years - 1 })}>−</button><span aria-live="polite">{thisYear() + goal.years}</span><button aria-label="A year later" disabled={goal.years >= 30} onClick={() => set({ years: goal.years + 1 })}>+</button></span><span className="soft">in {yearsText(goal.years)}</span>{say("years", "2030 tak")}</div>
      </div>
      <aside className="box sum" aria-live="polite">
        <p><span>Full cost today</span><b>{range(goal.low, goal.high)}</b></p>
        <p><span>Your part</span><b>{shortRupees(today)}</b></p>
        <p><span>By {thisYear() + goal.years}, as prices rise</span><b>{shortRupees(middle)}</b></p>
        <hr />
        <p className="big"><span>To save each month</span><b>about {rupees(roundTo(need, 100))}</b></p>
        <div className="bar tall"><i className={need > spare ? "too" : ""} style={{ width: `${clamp((need / Math.max(need, spare, 1)) * 100)}%` }} />{need > spare && spare > 0 && <u style={{ left: `${(spare / need) * 100}%` }} />}</div>
        <p className="soft">{spare <= 0 ? "Nothing is left over in your month yet." : need > spare ? `That is more than the ${rupees(spare)} you have left each month. More years or a smaller part would help.` : `You have ${rupees(spare)} left each month.`}</p>
        <Nav onBack={onBack} next="Save this goal" off={goal.low > goal.high || goal.high < 1_000} onNext={() => onSave(goal)} />
      </aside>
    </section>
  );
}

export function GoalList({ player, onEdit, onRemove, onAdd, onDone, onBack }: { player: Player; onEdit: (i: number) => void; onRemove: (i: number) => void; onAdd: () => void; onDone: () => void; onBack: () => void }) {
  const a = assess(player);
  return (
    <section className="page">
      <Title>{player.goals.length > 1 ? "Your goals" : "Your goal"}</Title>
      <div className="cards">
        {player.goals.map((g, i) => (
          <article key={i} className="box goal"><small>By {thisYear() + g.years}</small><h2>{g.name}</h2><p>{range(g.low, g.high)}{g.share < 100 && `, you pay ${g.share}%`}</p><p><b>about {rupees(roundTo(a.pots.find((p) => p.id === `goal${i}`)?.need ?? 0, 100))}</b> a month</p><div><button className="link" onClick={() => onEdit(i)}>Change</button><button className="link" onClick={() => onRemove(i)}>Remove</button></div></article>
        ))}
        {player.goals.length < 3 && <button className="box add" onClick={onAdd}>{player.goals.length === 1 ? "Add something for the long run" : "Add another"}</button>}
      </div>
      <p className="lead">{a.spare <= 0 ? "Nothing is left over in your month yet, so these will have to wait a little." : a.short >= 100 ? `Together they need about ${rupees(roundTo(a.needed, 100))} a month. You have ${rupees(a.spare)} left over.` : `You have ${rupees(a.spare)} left over each month, which covers ${player.goals.length > 1 ? "them all" : "this"}.`}</p>
      <Nav onBack={onBack} onNext={onDone} next="These are my goals" off={!player.goals.length} />
    </section>
  );
}

/** For money without a name on it: only a date and a comfortable amount. */
export function GrowForm({ player, advisor, onDone, onBack }: { player: Player; advisor: Advisor; onDone: (grow: Grow) => void; onBack: () => void }) {
  const spare = Math.max(0, assess(player).spare);
  const [years, setYears] = useState(player.grow?.years ?? 10);
  const [monthly, setMonthly] = useState(Math.min(player.grow?.monthly ?? roundTo(spare * 0.7, 500), spare));
  const share = (n: number) => Math.round((spare * n) / 100);
  const say = (topic: FigureTopic, hint: string) => <OwnFigures topic={topic} hint={hint} advisor={advisor} onUse={(f) => { if (f.years !== undefined) setYears(f.years); const each = f.monthly ?? (f.monthly_share === undefined ? undefined : share(f.monthly_share)); if (each !== undefined) setMonthly(Math.min(each, spare)); }} />;
  return (
    <section className="ask">
      <div className="ask-body">
        <Title>That’s a good enough reason</Title>
        <p className="lead">You don’t need a goal to start. Safety money comes first, and the rest can grow.</p>
        <h2 id="when">When might you need this money?</h2>
        <div className="chips" role="group" aria-labelledby="when">{([[3, "In about 3 years"], [5, "In 5 years"], [10, "10 years or later"], [20, "Not for a very long time"]] as const).map(([n, label]) => <button key={n} className={years === n ? "on" : ""} aria-pressed={years === n} onClick={() => setYears(n)}>{label}</button>)}{![3, 5, 10, 20].includes(years) && <button className="on" aria-pressed>In {yearsText(years)}</button>}</div>
        {say("grow_years", "Shaayad 7 saal baad")}
        <label className="h2" htmlFor="monthly">How much feels comfortable each month?</label>
        <p className="figure" aria-live="polite">{rupees(monthly)}</p>
        <input id="monthly" type="range" min={0} max={spare} step={Math.max(100, roundTo(spare / 50, 100))} value={monthly} style={{ "--at": `${spare ? (monthly / spare) * 100 : 0}%` } as React.CSSProperties} onChange={(e) => setMonthly(Number(e.target.value))} />
        <div className="ends"><span>₹0</span><span>{rupees(spare)} left over</span></div>
        {say("grow_monthly", "5 hazaar theek hai")}
        <Nav onBack={onBack} onNext={() => onDone({ years, monthly })} />
      </div>
      <Art of="road" />
    </section>
  );
}
