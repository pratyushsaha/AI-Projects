"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bombPayout } from "../lib/experiments";
import { rupees } from "../lib/money";
import { assess, traceFor } from "../lib/profile";
import { followUps, type Known, pathFor, paysTopic, PICKS, QUESTIONS, YOU, optionsOf, type Topic } from "../lib/questions";
import type { Heard, Which } from "../lib/listen";
import type { StepInput } from "../lib/steps";
import type { Player, Trace } from "../lib/types";
import Panel, { type Entry } from "./panel";
import Scene, { type Sky } from "./scene";
import Ask from "./stages/ask";
import Boxes from "./stages/boxes";
import { CostCheck, MonthCheck, PhoneSignals, Reads } from "./stages/estimates";
import Life from "./stages/life";
import Nerves from "./stages/nerves";
import Patience from "./stages/patience";
import Result from "./stages/result";
import { GoalWords } from "./stages/words";
import { type Advice, useAdvisor } from "./use-advisor";

const PART: Record<StepInput["step"], string> = { question: "Instincts", mismatch: "Result", explain: "Plan", pushback: "Your push-back", reply: "Your push-back" };
const EXPERIMENTS = ["boxes", "patience", "nerves"] as const;
type Experiment = (typeof EXPERIMENTS)[number];
type Picked = { topic: Topic; text: string; ai: boolean };
type Chapter = "Your world" | "Near goal" | "Big goal" | "Instincts" | "Ten years" | "Your plan";
type Step = { id: string; chapter: Chapter; topic?: Topic };
const CHAPTERS: Chapter[] = ["Your world", "Near goal", "Big goal", "Instincts", "Ten years", "Your plan"];
const SKY: Record<Chapter, Sky> = { "Your world": "morning", "Near goal": "evening", "Big goal": "evening", Instincts: "night", "Ten years": "morning", "Your plan": "morning" };
/** The page where a chapter's hidden explanations are shown. */
const REVEAL: Partial<Record<Chapter, string>> = { "Your world": "month", "Near goal": "short_cost", "Big goal": "long_cost", Instincts: "life" };
const PAUSE = 650;

const fresh = (seed: number): Player => ({ seed, boxes: 0, patience: [false, false, false, false, false], often: [0, 0, 0, 0, 0, 0], seldom: [0, 0], answers: [], nudges: { income: 0, short: 0, long: 0 }, details: { short: {}, long: {} }, decisions: {}, reason: null });

/** Every page in order. Goals decide which follow-ups appear, so this is worked out again after each answer. */
const cost = (d: { budget?: number; price?: number }): Known => (d.budget ? "part" : d.price ? "price" : undefined);
const budgets = (d: Player["details"]) => ({ short: cost(d.short), long: cost(d.long) });
function stepsFor({ answers, details }: Pick<Player, "answers" | "details">, picked: readonly Picked[]): Step[] {
  const path = pathFor(answers, [], budgets(details));
  const ask = (chapter: Chapter) => (topic: Topic): Step => ({ id: topic, chapter, topic });
  return [
    ...path.you.map(ask("Your world")),
    { id: "month", chapter: "Your world" },
    { id: "signals", chapter: "Your world" },
    ...path.short.map(ask("Near goal")),
    { id: "short_cost", chapter: "Near goal" },
    ...path.long.map(ask("Big goal")),
    { id: "long_cost", chapter: "Big goal" },
    ...EXPERIMENTS.map((id): Step => ({ id, chapter: "Instincts" })),
    ...path.instincts.map(ask("Instincts")),
    ...Array.from({ length: PICKS }, (_, i): Step => ({ id: `pick${i}`, chapter: "Instincts", topic: picked[i]?.topic })),
    { id: "life", chapter: "Ten years" },
    { id: "result", chapter: "Your plan" },
  ];
}

/** Everything lives in memory. Closing the page clears it. */
export default function Game() {
  const [at, setAt] = useState<string | null>(null);
  const [player, setPlayer] = useState<Player>(() => fresh(1));
  const [picked, setPicked] = useState<Picked[]>([]);
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [preview, setPreview] = useState<number | null>(null);
  /** What was understood from typed words, shown in the street before it is accepted. */
  const [heard, setHeard] = useState<Heard | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [thinking, setThinking] = useState(false);
  const advisor = useAdvisor();
  const main = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const replies = useRef(new Map<string, Promise<Advice>>());

  // Going back and forth must not log the same step twice.
  const log = useCallback((part: string, entry: Trace, extra: { hold?: Chapter; key?: string } = {}) => setEntries((list) => {
    if (list.some((e) => e.part === part && e.text === entry.text)) return list;
    const next = { part, ...entry, ...extra };
    // A changed answer replaces the old line about it.
    return extra.key && list.some((e) => e.key === extra.key) ? list.map((e) => (e.key === extra.key ? next : e)) : [...list, next];
  }), []);
  const askLive = advisor.ask;
  const ask = useCallback(
    (input: StepInput) => {
      // The same question with the same choices gets the same reply, so revisiting a page costs nothing.
      const key = JSON.stringify(input);
      const known = replies.current.get(key);
      if (known) return known;
      const reply = (async () => {
        setThinking(true);
        const advice = await askLive(input);
        setThinking(false);
        const part = PART[input.step];
        if (advice.rejected) log(part, { by: "Rule", text: `Rejected the AI's reply because ${advice.rejected}.` });
        else if (advice.reason) log("Live AI", { by: "Rule", text: `${advice.reason}, so you see prewritten text instead.` });
        const what = { question: "Chose the next question", mismatch: "Asked about the mismatch", explain: "Explained the plan", pushback: "Answered you", reply: "Read your words and answered" }[input.step];
        log(part, { by: advice.by, text: `${what}. ${advice.why}` }, input.step === "question" ? { hold: "Instincts" } : {});
        return advice;
      })();
      replies.current.set(key, reply);
      return reply;
    },
    [askLive, log],
  );

  const { answers: given, details } = player;
  const steps = useMemo(() => stepsFor({ answers: given, details }, picked), [given, details, picked]);
  const answered = (topic?: Topic) => topic !== undefined && player.answers.some((a) => a.topic === topic);
  const done = (step: Step) => (step.id === "life" ? Object.keys(player.decisions).length === 6 : step.topic || step.id.startsWith("pick") ? answered(step.topic) : seen.has(step.id));
  const firstOpen = steps.findIndex((s) => !done(s));
  const reach = firstOpen === -1 ? steps.length - 1 : firstOpen;
  const index = steps.findIndex((s) => s.id === at);
  const step = steps[index];

  const show = useCallback((id: string | null, how: "push" | "replace" | "none" = "push") => {
    clearTimeout(timer.current);
    setPreview(null);
    setHeard(null);
    setAt(id);
    if (how === "push") window.history.pushState({ at: id }, "");
    if (how === "replace") window.history.replaceState({ at: id }, "");
  }, []);

  // The browser's own back and forward buttons move between pages too.
  const canShow = useRef<(id: string) => boolean>(() => false);
  canShow.current = (id) => { const i = steps.findIndex((s) => s.id === id); return i >= 0 && i <= reach; };
  useEffect(() => {
    const move = (e: PopStateEvent) => {
      const id = (e.state as { at?: string | null } | null)?.at ?? null;
      show(id !== null && canShow.current(id) ? id : null, "none");
    };
    window.addEventListener("popstate", move);
    return () => window.removeEventListener("popstate", move);
  }, [show]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    main.current?.querySelector("h1")?.focus({ preventScroll: true });
    // On a phone the chapter list scrolls sideways, so keep the current one in view.
    const chapter = main.current?.querySelector<HTMLElement>(".chapters [aria-current]");
    chapter?.closest("ol")?.scrollTo({ left: chapter.offsetLeft - 60 });
  }, [at]);

  // The AI picks the last two questions, one at a time.
  const pickNeeded = step?.id === `pick${picked.length}`;
  useEffect(() => {
    if (!pickNeeded) return;
    let current = true;
    void ask({ step: "question", player }).then((a) => current && setPicked((list) => (list.some((p) => p.topic === a.topic) ? list : [...list, { topic: a.topic!, text: a.text, ai: a.by === "AI" }])));
    return () => { current = false; };
  }, [pickNeeded, player, ask]);

  const start = () => {
    const asked = Number(new URLSearchParams(window.location.search).get("seed"));
    const seed = Number.isInteger(asked) && asked > 0 && asked < 4294967296 ? asked : crypto.getRandomValues(new Uint32Array(1))[0];
    advisor.reset();
    replies.current.clear();
    setEntries([]);
    setPicked([]);
    setSeen(new Set());
    setPlayer(fresh(seed));
    show("phone");
  };
  const { listen } = advisor;
  const hear = async (which: Which, text: string) => {
    setThinking(true);
    const result = await listen(which, text);
    setThinking(false);
    if (result.rejected) log("Live AI", { by: "Rule", text: `Rejected the AI's reading because ${result.rejected}.` });
    else if (result.reason) log("Live AI", { by: "Rule", text: `${result.reason}, so you see prewritten text instead.` });
    return result;
  };
  const update = (change: Partial<Player>) => setPlayer((p) => ({ ...p, ...change }));

  const answer = (topic: Topic, option: number) => {
    const same = player.answers.some((a) => a.topic === topic && a.option === option);
    let answers = player.answers;
    let details = player.details;
    if (!same) {
      const changed = player.answers.map((a) => (a.topic === topic ? { topic, option } : a));
      if (!answered(topic)) changed.push({ topic, option });
      // Changing a goal removes the follow-ups to the old one.
      details = without(player.details, topic);
      const path = pathFor(changed, picked.map((p) => p.topic), budgets(details));
      const valid = new Set(Object.values(path).flat());
      answers = changed.filter((a) => valid.has(a.topic));
      const goal = topic === "short_goal" ? "short" : topic === "long_goal" ? "long" : null;
      // A new answer means a different life, so the ten years start again.
      update({ answers, details, decisions: {}, reason: null, ...(goal ? { nudges: { ...player.nudges, [goal]: 0 } } : {}) });
      log(step.chapter, { by: "Code", text: `Read “${optionsOf(topic)[option].label}” as a clue about ${QUESTIONS[topic].about.replace(/\bthey\b|\bthem\b/g, "you").replace(/\btheir\b/g, "your")}: ${optionsOf(topic)[option].reads ?? "one part of your risk score"}.` }, { hold: chapterOf(topic), key: topic });
    }
    const list = stepsFor({ answers, details }, picked);
    const after = list.slice(list.findIndex((s) => s.id === at) + 1);
    // A first answer skips anything already said in their own words. A changed one goes page by page.
    const next = answered(topic) ? after[0] : after.find((s) => !(s.topic && answers.some((a) => a.topic === s.topic)))!;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(next.id), PAUSE);
  };
  /** Uses what was understood from the visitor's own words, then goes to the first thing they did not say. */
  const useHeard = (which: Which, heard: Heard, by: "AI" | "Code") => {
    const old = new Set(pathFor(player.answers, [])[which]);
    const answers = [...player.answers.filter((a) => !old.has(a.topic)), ...heard.answers];
    const details = { ...player.details, [which]: heard.details };
    update({ answers, details, nudges: { ...player.nudges, [which]: 0 }, decisions: {}, reason: null });
    const part = which === "short" ? "Near goal" : "Big goal";
    log(part, { by, text: `Read your own words as: ${heard.read.join(", ")}.` }, { key: `${which}_words` });
    const list = stepsFor({ answers, details }, picked);
    const next = list.find((s) => s.chapter === part && !(s.topic && answers.some((a) => a.topic === s.topic)))!;
    setHeard(null);
    show(next.id);
  };
  const finish = (id: string) => {
    setSeen((s) => new Set(s).add(id));
    show(steps[index + 1].id);
  };
  const experiment = (id: Experiment, change: Partial<Player>) => {
    update(change);
    log("Experiments", traceFor({ ...player, ...change })[id], { hold: "Instincts" });
    if (id === "boxes") void advisor.start();
    finish(id);
  };

  // Hovering an option shows it in the street, and in the estimate, before it is chosen.
  const shown = useMemo(() => {
    if (heard) {
      const said = new Set(heard.answers.map((a) => a.topic));
      return [...player.answers.filter((a) => !said.has(a.topic)), ...heard.answers];
    }
    if (preview === null || !step?.topic) return player.answers;
    return [...player.answers.filter((a) => a.topic !== step.topic), { topic: step.topic, option: preview }];
  }, [heard, preview, step?.topic, player.answers]);
  const which: Which | null = step?.topic === "short_goal" ? "short" : step?.topic === "long_goal" ? "long" : null;
  const world = useMemo(() => assess({ ...player, answers: shown, details: heard && which ? { ...player.details, [which]: heard.details } : preview !== null && step?.topic ? without(player.details, step.topic) : player.details }), [player, shown, heard, which, preview, step?.topic]);

  if (!step) {
    return (
      <main ref={main} className="intro">
        <Scene answers={INTRO} sky="evening" />
        <div className="card">
          <p className="brand">Nerve check</p>
          <h1 tabIndex={-1}>How much risk can you really take?</h1>
          <p className="lead">Most investing apps ask, then believe you. Here you build a street that looks like your life, play three quick experiments and live ten years of money. Then you see whether your choices match your words.</p>
          <div className="nav">
            <button className="primary" onClick={start}>Start building</button>
            {player.answers.length > 0 && <button onClick={() => show(steps[reach].id)}>Carry on where I was</button>}
          </div>
          <p className="note">About 8 minutes. No sign-up. Typing is optional, and no question asks for your salary.</p>
          <details>
            <summary>What happens to my answers?</summary>
            <p>They stay in this browser tab and disappear when you close it. When live AI is on, your choices and scores are sent to Anthropic&apos;s API to write the replies, without your name. If you type something, those words are sent too, so leave out names and private details. The game does not save them. The phone data in the game is made up, and nothing is read from your phone.</p>
          </details>
          <p className="note">For learning only. This is not financial advice or a psychological assessment, and incomes, loans and markets are simulated.</p>
        </div>
      </main>
    );
  }

  // Nothing explains what a question is for until its chapter is over.
  const over = (name: string) => { const id = REVEAL[name as Chapter]; return !id || steps.findIndex((s) => s.id === id) <= reach; };
  const visible = entries.filter((e) => !e.hold || over(e.hold));
  const chapter = step.chapter;
  const inChapter = steps.filter((s) => s.chapter === chapter);
  const street = index < steps.length - 2;
  const goal = chapter === "Near goal" ? "short" : "long";
  const pick = step.id.startsWith("pick") ? picked[Number(step.id.slice(4))] : undefined;
  const topic = step.topic;
  const tried = EXPERIMENTS.includes(step.id as Experiment) && seen.has(step.id);
  const isCheck = ["month", "signals", "short_cost", "long_cost"].includes(step.id);
  const goalKnown = shown.some((a) => a.topic === `${goal}_goal`);
  const narrowing = topic && (chapter === "Near goal" || chapter === "Big goal") && goalKnown && (topic === `${goal}_goal` || followUps(goal, player.answers.find((a) => a.topic === `${goal}_goal`)?.option).includes(topic));

  return (
    <div className="play">
      <main ref={main} className={street ? `street ${SKY[chapter]}` : ""}>
        {street && <Scene answers={chapter === "Your world" && topic ? shown.filter((a) => a.topic !== "month_end" && a.topic !== "who_calls") : shown} sky={SKY[chapter]} />}
        <nav className="chapters" aria-label="Chapters">
          <ol>
            {CHAPTERS.map((name) => {
              const i = steps.findIndex((s) => s.chapter === name);
              return <li key={name}><button disabled={i > reach} aria-current={name === chapter ? "step" : undefined} onClick={() => show(steps[i].id)}>{name}</button></li>;
            })}
          </ol>
        </nav>
        <div className={street ? "card" : "page"}>
          {street && <p className="step">{chapter}, {inChapter.indexOf(step) + 1} of {inChapter.length}</p>}
          <div className="turn" key={step.id}>
            {topic && (!step.id.startsWith("pick") || pick) && (
              <Ask topic={topic} text={pick?.text ?? QUESTIONS[topic].question} ai={pick?.ai} chosen={player.answers.find((a) => a.topic === topic)?.option} estimate={narrowing ? world.goals[goal] : undefined} onChoose={(o) => answer(topic, o)} onPreview={setPreview} />
            )}
            {(topic === "short_goal" || topic === "long_goal") && <GoalWords which={goal} listen={hear} onHear={setHeard} onUse={(h, by) => useHeard(goal, h, by)} />}
            {step.id.startsWith("pick") && !pick && <h1 tabIndex={-1} className="question thinking">Choosing your next question</h1>}
            {step.id === "month" && <MonthCheck household={world.household} nudge={player.nudges.income} onNudge={(income) => update({ nudges: { ...player.nudges, income }, decisions: {}, reason: null })}><Reads topics={YOU} answers={player.answers} onChange={show} /></MonthCheck>}
            {step.id === "signals" && <PhoneSignals signals={world.signals} uneven={world.uneven} months={world.emergencyMonths} />}
            {(step.id === "short_cost" || step.id === "long_cost") && <CostCheck which={goal} estimate={world.goals[goal]} household={world.household} nudge={player.nudges[goal]} onNudge={(n) => update({ nudges: { ...player.nudges, [goal]: n }, decisions: {}, reason: null })}><Reads topics={inChapter.flatMap((s) => s.topic ?? [])} answers={player.answers} details={player.details[goal]} onChange={show} /></CostCheck>}
            {tried ? <Tried id={step.id as Experiment} player={player} /> : (
              <>
                {step.id === "boxes" && <Boxes seed={player.seed} onDone={(boxes) => experiment("boxes", { boxes })} />}
                {step.id === "patience" && <Patience onDone={(patience) => experiment("patience", { patience })} />}
                {step.id === "nerves" && <Nerves seed={player.seed} onDone={(often, seldom) => experiment("nerves", { often, seldom })} />}
              </>
            )}
            {step.id === "life" && <Life player={player} log={log} onDecide={(decisions) => update({ decisions })} onDone={() => show("result")} />}
            {step.id === "result" && <Result player={player} ask={ask} log={log} onReason={(reason) => update({ reason })} onChange={() => show("phone")} onAgain={start} />}
          </div>
          {step.id !== "result" && (
            <div className="nav">
              <button onClick={() => window.history.back()}>Back</button>
              {step.id !== "life" && (isCheck || tried || done(step)) && <button className="primary" onClick={() => (isCheck ? finish(step.id) : show(steps[index + 1].id))}>{isCheck && !seen.has(step.id) ? "Looks right" : "Next"}</button>}
              {step.topic && Object.keys(player.decisions).length > 0 && <span className="note">A new answer restarts your ten years.</span>}
            </div>
          )}
        </div>
      </main>
      <Panel entries={visible} held={entries.length - visible.length} thinking={thinking} />
    </div>
  );
}

const chapterOf = (topic: Topic): Chapter => (YOU.includes(topic) ? "Your world" : pathHas("short", topic) ? "Near goal" : pathHas("long", topic) ? "Big goal" : "Instincts");
const pathHas = (which: Which, topic: Topic) => topic === `${which}_goal` || [0, 1, 2, 3].some((i) => followUps(which, i).includes(topic));

/** Tapping an answer overrides anything exact the visitor said about it earlier. */
function without(details: Player["details"], topic: Topic): Player["details"] {
  if (topic === "short_goal") return { ...details, short: {} };
  if (topic === "long_goal") return { ...details, long: {} };
  const which = pathHas("short", topic) ? "short" : pathHas("long", topic) ? "long" : null;
  if (!which) return details;
  const { months, guests, share, price }: Player["details"]["short"] = details[which];
  // Saying who pays goes with a stated price. Any other new detail replaces it.
  const whoPays = [0, 1, 2, 3].some((i) => paysTopic(which, i) === topic);
  return { ...details, [which]: { ...(months && { months }), ...(guests && topic !== "wedding_guests" && { guests }), ...(share && !whoPays && { share }), ...(price && whoPays && { price }) } };
}

/** The street on the first page. */
const INTRO: Player["answers"] = [
  { topic: "place", option: 1 }, { topic: "phone", option: 0 }, { topic: "who_calls", option: 1 }, { topic: "short_goal", option: 0 }, { topic: "wedding_guests", option: 2 },
  { topic: "wedding_evening", option: 1 }, { topic: "long_goal", option: 0 }, { topic: "home_kind", option: 1 },
];

/** Knowing where the bomb was would spoil a second try, so only the first one counts. */
function Tried({ id, player }: { id: Experiment; player: Player }) {
  const what = {
    boxes: `You opened ${player.boxes} boxes and ${bombPayout(player.seed, player.boxes) ? `kept ${rupees(bombPayout(player.seed, player.boxes))}` : "hit the bomb"}.`,
    patience: `You chose to wait ${player.patience.filter(Boolean).length} times out of 5.`,
    nerves: `You invested in ${player.often.filter((s) => s > 0).length} of the 6 single turns.`,
  }[id];
  return <><h1 tabIndex={-1}>You have played this one</h1><p>{what} Only a first try shows your instinct, so this one stays as it is. Everything else can be changed.</p></>;
}
