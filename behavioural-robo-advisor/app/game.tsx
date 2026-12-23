"use client";

import { useEffect, useRef, useState } from "react";
import { TOPICS } from "../lib/chat";
import { estimateGoal } from "../lib/goals";
import { guessMoney } from "../lib/household";
import { goalFrom, type Idea, type Reply, type Wish } from "../lib/steps";
import { type Goal, newPlayer, type Player, PlayerSchema } from "../lib/types";
import Art from "./art";
import { Title } from "./parts";
import Boxes from "./stages/boxes";
import Chat from "./stages/chat";
import Coins from "./stages/coins";
import Crash from "./stages/crash";
import { Build, type Draft, Entry, GoalList, GrowForm, Ideas, Pick, Prompt } from "./stages/goals";
import LifeStage from "./stages/life";
import Month from "./stages/month";
import Pause from "./stages/pause";
import Portfolio from "./stages/portfolio";
import { Fall, Hub, Say } from "./stages/risk";
import Safety from "./stages/safety";
import Summary from "./stages/summary";
import { type By, useAdvisor } from "./use-advisor";

const SECTIONS = ["Getting to know you", "Your goals", "Your risk style", "Your portfolio", "Life happens", "Your summary"] as const;
type Page =
  | { at: "start" | "month" | "safety" | "met" | "entry" | "ideas" | "pick" | "list" | "grow" | "agreed" | "say" | "fall" | "hub" | "boxes" | "coins" | "crash" | "portfolio" | "life" | "summary" }
  | { at: "chat"; index: number }
  | { at: "prompt"; index: 0 | 1 }
  | { at: "build"; draft: Draft };
const SECTION: Record<Page["at"], number> = { start: -1, chat: 0, month: 0, safety: 0, met: 0, entry: 1, prompt: 1, ideas: 1, pick: 1, build: 1, list: 1, grow: 1, agreed: 1, say: 2, fall: 2, hub: 2, boxes: 2, coins: 2, crash: 2, portfolio: 3, life: 4, summary: 5 };
const SAVE = "nerve-check-4";

export default function Game() {
  const [player, setPlayer] = useState<Player>(() => newPlayer(1));
  const [trail, setTrail] = useState<Page[]>([{ at: "start" }]);
  const [reached, setReached] = useState(-1);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [ideas, setIdeas] = useState<By<Idea[]> | null>(null);
  const [back, setBack] = useState<string>();
  const advisor = useAdvisor();
  const asked = useRef(0);
  const page = trail.at(-1)!;
  const section = SECTION[page.at];

  // A refresh should not lose the game. It is kept in this tab only.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE) ?? "null");
      const was = PlayerSchema.safeParse(saved?.player);
      if (was.success && saved.reached >= 0) { setPlayer(was.data); setReached(saved.reached); setTrail([{ at: "start" }, saved.page]); }
    } catch { /* Nothing usable was saved, so start fresh. */ }
  }, []);
  useEffect(() => {
    // Pages that lean on unsaved work reopen at the start of their section.
    if (page.at !== "start") sessionStorage.setItem(SAVE, JSON.stringify({ player, reached, page: page.at === "ideas" || page.at === "prompt" || page.at === "build" ? { at: "entry" } : page }));
  }, [player, reached, page]);
  useEffect(() => { window.scrollTo(0, 0); setReached((r) => Math.max(r, section)); }, [page, section]);

  const nav = useRef<HTMLElement>(null);
  useEffect(() => { const on = nav.current?.querySelector<HTMLElement>("[aria-current]"); if (on) nav.current!.scrollLeft = on.offsetLeft - nav.current!.offsetLeft - 12; }, [section]);

  const change = (part: Partial<Player>) => setPlayer((p) => ({ ...p, ...part }));
  const go = (next: Page) => setTrail((t) => [...t, next]);
  const goBack = () => setTrail((t) => (t.length > 1 ? t.slice(0, -1) : t));
  const jump = (to: number) => go(([{ at: "chat", index: 0 }, player.goals.length ? { at: "list" } : player.grow ? { at: "grow" } : { at: "entry" }, player.say === null ? { at: "say" } : { at: "hub" }, { at: "portfolio" }, { at: "life" }, { at: "summary" }] as Page[])[to]);
  const begin = () => { advisor.reset(); void advisor.start(); setPlayer(newPlayer(Math.floor(Math.random() * 4294967296))); setReached(-1); setReplies([]); setIdeas(null); setBack(undefined); setTrail([{ at: "start" }, { at: "chat", index: 0 }]); };
  /** New facts about money or goals can move the suggestion, so a level chosen by hand is dropped. */
  const changeBasis = (part: Partial<Player>) => change({ ...part, dial: null });

  const saveGoal = (goal: Goal, index: number | null) => {
    changeBasis({ goals: index === null ? [...player.goals, goal] : player.goals.map((g, i) => (i === index ? goal : g)), grow: null });
    setTrail((t) => [...t.filter((p) => p.at !== "build" && p.at !== "pick" && p.at !== "list"), { at: "list" }]);
  };
  /** A goal someone described goes straight to its cost, with whatever they already told us filled in. */
  const wished = (wish: Wish) => {
    const made = goalFrom(player, wish);
    go(made ? { at: "build", draft: { goal: made.goal, index: null, stage: made.costed ? "adjust" : "budget" } } : wish.way === "grow" ? { at: "grow" } : { at: "prompt", index: 0 });
  };
  const reply = (index: 0 | 1, r: Reply) => {
    const all = index === 0 ? [r] : [replies[0] ?? { option: null }, r];
    setReplies(all);
    if (index === 0) return go({ at: "prompt", index: 1 });
    setIdeas(null);
    const turn = ++asked.current;
    void advisor.ideas(player, all).then((got) => turn === asked.current && setIdeas(got));
    go({ at: "ideas" });
  };
  const played = <K extends keyof Player["games"]>(game: K, result: Player["games"][K][number]) => {
    // Nine tries are kept: the first, which counts, and the latest eight.
    const tries = [...player.games[game], result];
    changeBasis({ games: { ...player.games, [game]: tries.length > 9 ? [tries[0], ...tries.slice(-8)] : tries }, trust: null });
    goBack();
  };
  const seedFor = (game: keyof Player["games"]) => (player.seed + player.games[game].length) >>> 0;

  const view = () => {
    switch (page.at) {
      case "start": return <Start onStart={begin} />;
      case "chat": return <Chat key={page.index} index={page.index} player={player} advisor={advisor} back={back} onBack={goBack} onAnswer={(answer, words) => {
        change({ answers: [...player.answers.filter((a) => a.topic !== answer.topic), answer] });
        setBack(words);
        go(page.index + 1 < TOPICS.length ? { at: "chat", index: page.index + 1 } : { at: "month" });
      }} />;
      // A month the player did not correct keeps following the chat.
      case "month": return <Month player={player} advisor={advisor} onBack={goBack} onDone={(money) => { changeBasis({ money: JSON.stringify(money) === JSON.stringify(guessMoney(player.answers)) ? null : money }); go({ at: "safety" }); }} />;
      case "safety": return <Safety player={player} advisor={advisor} onBack={goBack} onDone={(safetyMonths) => { changeBasis({ safetyMonths }); go({ at: "met" }); }} />;
      case "met": return <Pause title="Good to know you" moment="month" art="work" player={player} advisor={advisor} next="On to your goals" onBack={goBack} onNext={() => jump(1)} behind={<p>We put your answers together to guess your costs, using published prices for your city. No single answer decided anything, and your own changes always win. You’ll see everything we understood at the end, and can correct it.</p>} />;
      case "entry": return <Entry advisor={advisor} onBack={goBack} onPick={(way) => go(way === "known" ? { at: "pick" } : { at: "prompt", index: 0 })} onWish={wished} />;
      case "prompt": return <Prompt key={page.index} index={page.index} advisor={advisor} onBack={goBack} onSkip={() => go({ at: "grow" })} onAnswer={(r) => reply(page.index, r)} />;
      case "ideas": return <Ideas player={player} advisor={advisor} ideas={ideas} onBack={goBack} onWish={wished} onNone={() => go({ at: "grow" })} onTake={(goals) => { changeBasis({ goals, grow: null }); go({ at: "list" }); }} />;
      case "pick": return <Pick player={player} advisor={advisor} onBack={goBack} onPick={(kind) => go({ at: "build", draft: { goal: estimateGoal(player, kind), index: null, stage: "budget" } })} onWish={wished} />;
      case "build": return <Build key={page.draft.stage} player={player} advisor={advisor} draft={page.draft} onBack={goBack} onSave={(goal) => saveGoal(goal, page.draft.index)} onChange={(draft) => (draft.stage === page.draft.stage ? setTrail((t) => [...t.slice(0, -1), { at: "build", draft }]) : go({ at: "build", draft }))} />;
      case "list": return <GoalList player={player} onBack={goBack} onDone={() => go({ at: "agreed" })} onAdd={() => go({ at: "pick" })} onEdit={(i) => go({ at: "build", draft: { goal: player.goals[i], index: i, stage: "adjust" } })} onRemove={(i) => { changeBasis({ goals: player.goals.filter((_, n) => n !== i) }); if (player.goals.length === 1) setTrail((t) => [...t.filter((p) => p.at !== "list"), { at: "entry" }]); }} />;
      case "grow": return <GrowForm player={player} advisor={advisor} onBack={goBack} onDone={(grow) => { changeBasis({ grow, goals: [] }); go({ at: "agreed" }); }} />;
      case "agreed": return <Pause title="Your goals are set" moment="goals" art="road" player={player} advisor={advisor} next="On to your risk style" onBack={goBack} onNext={() => jump(2)} behind={<p>Costs come from published prices, and grow by 5% a year, or 8% for education. The plan aims at the middle of your budget, and saves enough to get there in 3 of 4 markets.</p>} />;
      case "say": return <Say player={player} advisor={advisor} onBack={goBack} onPick={(say) => { changeBasis({ say }); go({ at: "fall" }); }} />;
      case "fall": return <Fall player={player} advisor={advisor} onBack={goBack} onPick={(fall) => { changeBasis({ fall }); go({ at: "hub" }); }} />;
      case "hub": return <Hub player={player} advisor={advisor} onBack={goBack} onChange={changeBasis} onPlay={(at) => go({ at })} onNext={() => jump(3)} />;
      case "boxes": return <Boxes seed={seedFor("boxes")} advisor={advisor} onBack={goBack} onDone={(n) => played("boxes", n)} />;
      case "coins": return <Coins seed={seedFor("coins")} advisor={advisor} onBack={goBack} onDone={(r) => played("coins", r)} />;
      case "crash": return <Crash seed={seedFor("crash")} advisor={advisor} onBack={goBack} onDone={(m) => played("crash", m)} />;
      case "portfolio": return <Portfolio player={player} advisor={advisor} onBack={goBack} onChange={change} onNext={() => jump(4)} />;
      case "life": return <LifeStage player={player} advisor={advisor} onBack={goBack} onChange={change} onNext={() => jump(5)} />;
      case "summary": return <Summary player={player} advisor={advisor} onRestart={() => { sessionStorage.removeItem(SAVE); setTrail([{ at: "start" }]); }} onFix={(where) => (where === "month" ? go({ at: "month" }) : jump({ chat: 0, goals: 1, games: 2 }[where]))} />;
    }
  };
  return (
    <>
      <header className="bar-top">
        <span className="logo">Nerve check</span>
        {section >= 0 && <nav ref={nav} aria-label="Sections">{SECTIONS.map((name, i) => <button key={name} disabled={i > reached} aria-current={i === section ? "step" : undefined} onClick={() => i !== section && jump(i)}>{name}</button>)}</nav>}
      </header>
      <main className={`s${section}`}>{view()}</main>
    </>
  );
}

function Start({ onStart }: { onStart: () => void }) {
  return (
    <section className="ask start">
      <div className="ask-body">
        <Title>Investing that starts with you</Title>
        <p className="lead">Chat a little, play three short games, and get a portfolio that fits your life. Then see how it copes when life happens.</p>
        <button className="primary large" onClick={onStart}>Let’s start</button>
        <p className="soft">It takes about ten minutes. Our chat shapes your plan, and you can check and change what we understood. If you type an answer, an AI reads it, so leave out names and account details.</p>
      </div>
      <Art of="weekend" />
    </section>
  );
}
