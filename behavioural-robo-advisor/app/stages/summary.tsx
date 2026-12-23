"use client";

import { useMemo, useRef, useState } from "react";
import { CHAT } from "../../lib/chat";
import { chatLines } from "../../lib/insights";
import { rupees, shortRupees } from "../../lib/money";
import { nextTo } from "../../lib/portfolio";
import { assess, moneyStyle, oddsFor, oddsText, thisMonth } from "../../lib/profile";
import { signalsFor } from "../../lib/signals";
import { ABOUT, type About, moreTime, workedOut } from "../../lib/steps";
import type { Player } from "../../lib/types";
import { InsightCard, OwnChoice, PARTS_OF_MIX, Title, useReply, Waiting, Who } from "../parts";
import type { Advisor, By } from "../use-advisor";
import { Donut } from "./portfolio";
import { thisYear } from "./goals";

const CAPACITY = { low: "Little room for losses right now", medium: "Some room for losses", high: "Good room for losses" };

/** The whole plan in a handful of cards, with the details behind a tap. */
export default function Summary({ player, advisor, onFix, onRestart }: { player: Player; advisor: Advisor; onFix: (where: "chat" | "month" | "goals" | "games") => void; onRestart: () => void }) {
  const a = useMemo(() => assess(player), [player]);
  const odds = useMemo(() => oddsFor(player, a), [player, a]);
  const style = moneyStyle(player);
  const noticed = useReply(JSON.stringify(player), () => advisor.notice(player, "you"));
  const more = useMemo(() => moreTime(player), [player]);
  const lines = thisMonth(a).filter((l) => l.id !== "free");
  const { here } = nextTo(a.mix);
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const cards: { name: string; body: React.ReactNode }[] = [
    { name: "Your money style", body: <><p className="figure">{style.name}</p><p className="lead">{style.line}</p></> },
    { name: "What we noticed", body: noticed ? <InsightCard insight={noticed.value[0]} player={player} moment="you" by={noticed.by} /> : <Waiting /> },
    { name: "What you can afford to risk", body: <><p className="figure">{CAPACITY[a.afford.score < 35 ? "low" : a.afford.score < 65 ? "medium" : "high"]}</p><p className="lead">{a.spare > 0 ? `${rupees(a.spare)} is left each month` : "Nothing is left each month yet"}, and you have {a.afford.months.toFixed(1)} months of spending saved.</p></> },
    { name: "Your portfolio", body: <div className="with-donut"><Donut mix={a.mix} size={190} /><ul className="holds">{PARTS_OF_MIX.map(([k, n]) => <li key={k} className={k}><b>{n}<span>{a.mix[k]}%</span></b></li>)}</ul></div> },
    { name: a.goalPots.length ? "Your goals" : "Your money, growing", body: <><ul className="lines">{odds.filter((o) => o.pot.goal || !a.goalPots.length).map((o) => <li key={o.pot.id}><span>{o.pot.name}<small>{thisYear() + o.pot.years}</small></span><b>{o.pot.goal ? `${oddsText(o.chance)} chance` : o.likely ? `${shortRupees(o.likely)} or more in 3 of 4 markets` : "Starts once there is room in your month"}</b></li>)}</ul>{more && <p className="soft">Give “{more.name}” {more.years} more {more.years === 1 ? "year" : "years"}, and its chance becomes {more.chance}.</p>}</> },
    ...(noticed && noticed.value.length > 1 ? noticed.value.slice(1).map((x, i) => ({ name: i ? "And one more" : "Something else we noticed", body: <InsightCard insight={x} player={player} moment="you" by={noticed.by} /> })) : []),
    { name: "What to do this month", body: lines.length && a.spare > 0 ? <ol className="todo">{lines.map((l) => <li key={l.id}>Put <b>{rupees(l.amount)}</b> into {l.id === "safety" ? "safety money" : `“${l.name}”`}</li>)}<li>Do it on payday, before it can be spent</li></ol> : <p className="lead">{workedOut(player, "this_month")}</p> },
  ];
  const go = (i: number) => { const el = rail.current?.children[i] as HTMLElement | undefined; if (el) rail.current!.scrollTo({ left: el.offsetLeft - rail.current!.offsetLeft, behavior: "smooth" }); };
  const onScroll = () => {
    const el = rail.current;
    if (!el) return;
    const ends = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setAt(ends ? cards.length - 1 : [...el.children].reduce((best, c, i) => (Math.abs((c as HTMLElement).offsetLeft - el.offsetLeft - el.scrollLeft) < Math.abs((el.children[best] as HTMLElement).offsetLeft - el.offsetLeft - el.scrollLeft) ? i : best), 0));
  };
  return (
    <section className="summary">
      <div className="head"><Title>This is you, in a few cards</Title><div><button aria-label="Previous card" disabled={at === 0} onClick={() => go(at - 1)}>←</button><button aria-label="Next card" disabled={at >= cards.length - 1} onClick={() => go(at + 1)}>→</button></div></div>
      <div className="rail" ref={rail} onScroll={onScroll} tabIndex={0} role="group" aria-label="Summary cards">{cards.map((c, i) => <article key={c.name} className={`card c${i % 4}`}><h2>{c.name}</h2>{c.body}</article>)}</div>
      <div className="dots centre" aria-hidden="true">{cards.map((c, i) => <i key={c.name} className={i === at ? "on" : ""} />)}</div>
      <Ask player={player} advisor={advisor} />
      <div className="more">
        <details><summary>What we understood about you</summary>
          <p>Your chat shaped the first guess at your month. If something is off, change it and the plan follows.</p>
          <ul className="understood">{chatLines(player).map((l) => <li key={l.topic}><span>{CHAT[l.topic].ask}</span><b>{l.answer}</b><small>{l.understood ? `We took this as: ${l.understood}` : "We drew nothing from this"}</small></li>)}</ul>
          <div className="nav"><button onClick={() => onFix("chat")}>Change my answers</button><button onClick={() => onFix("month")}>Change my month</button><button onClick={() => onFix("goals")}>Change my goals</button><button onClick={() => onFix("games")}>Replay the games</button></div>
        </details>
        <Phone player={player} />
        <details><summary>How this works</summary>
          <p>Three things set your risk level: what you said ({a.said} of 100), what you did ({a.acted}), and what you can afford ({a.afford.score}). The plan uses the first two, and never goes above the third.</p>
          <ul>{a.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          <p>Your mix sits on the efficient frontier: the best expected return for each amount of ups and downs (Markowitz, 1952). Each goal gets its own mix, and the chances come from 1,000 random markets. For every ₹1,00,000, a typical year might add {rupees(here.typical)}.</p>
          <p>Rules and maths make every decision. The AI reads what you type, suggests goals and explains things in plain words. It can’t change a number.</p>
        </details>
      </div>
      <div className="nav"><button onClick={onRestart}>Start over</button></div>
      <p className="soft fine">This is a learning project and not financial advice. It names no real funds, and nothing is bought or sold.</p>
    </section>
  );
}

function Ask({ player, advisor }: { player: Player; advisor: Advisor }) {
  const [open, setOpen] = useState<About | null>(null);
  const [answers, setAnswers] = useState<Partial<Record<About, By<string>>>>({});
  const ask = (about: About) => { setOpen(about); if (!answers[about]) void advisor.write({ step: "answer", player, about }).then((got) => setAnswers((all) => ({ ...all, [about]: got }))); };
  const got = open && answers[open];
  return (
    <div className="box qa"><h2>Ask about your plan</h2><div className="chips">{(Object.keys(ABOUT) as About[]).map((k) => <button key={k} className={open === k ? "on" : ""} aria-pressed={open === k} onClick={() => ask(k)}>{ABOUT[k](player)}</button>)}</div>
      <OwnChoice topic="ask" label="Type your own question" hint="Is mahine kya karun?" advisor={advisor} yes="Yes, tell me" onPick={(option) => ask((Object.keys(ABOUT) as About[])[option!])} />
      {open && <div role="status">{got ? <><p className="lead">{got.value}</p><Who by={got.by} /></> : <Waiting />}</div>}</div>
  );
}

function Phone({ player }: { player: Player }) {
  const s = signalsFor(player);
  const most = Math.max(...s.income);
  return (
    <details><summary>See how phone data could help</summary>
      <p><b>This data is made up.</b> With your permission, a lender or advisor could learn some of this without asking a single question. It would need careful testing first, and it changes nothing in your plan.</p>
      <div className="phone"><figure><div className="months">{s.income.map((n, i) => <i key={i} style={{ height: `${(n / most) * 100}%` }} />)}</div><figcaption>Money coming in, last 12 months. {s.unevenness < 4 ? "Steady" : `It moves about ${s.unevenness}% from month to month`}</figcaption></figure>
        <ul className="lines"><li><span>Bills paid late last year</span><b>{s.late} of 12</b></li><li><span>Days a month with a UPI payment</span><b>{s.upiDays}</b></li></ul></div>
    </details>
  );
}
