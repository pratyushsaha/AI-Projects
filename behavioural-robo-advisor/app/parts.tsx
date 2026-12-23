"use client";

import { useEffect, useId, useRef, useState } from "react";
import { evidenceFor, type Insight, type Moment } from "../lib/insights";
import { clamp, roundTo, shortRupees } from "../lib/money";
import { type Figures, type FigureTopic, inWords } from "../lib/spoken";
import { askedAs, type Heard, type ReadTopic, unread } from "../lib/steps";
import type { Mix, Player } from "../lib/types";
import type { Advisor, By } from "./use-advisor";

export const PARTS_OF_MIX = [["equity", "Shares"], ["debt", "Deposits and bonds"], ["gold", "Gold"]] as const;

/** Moves focus to the heading of each new page, so keyboards and screen readers follow along. */
export function Title({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>;
}
export const Who = ({ by }: { by: "AI" | "Code" }) => <small className="who">{by === "AI" ? "Written for you by AI" : "Worked out from your numbers"}</small>;
export const Waiting = ({ children = "Thinking about what you told us" }: { children?: React.ReactNode }) => <p className="waiting" role="status">{children}</p>;
export const Nav = ({ onBack, onNext, next = "Next", off = false }: { onBack?: () => void; onNext: () => void; next?: string; off?: boolean }) => <div className="nav">{onBack && <button onClick={onBack}>Back</button>}<button className="primary" onClick={onNext} disabled={off}>{next}</button></div>;

/** Runs a request once for each `key`, and ignores replies that arrive after the page has moved on. */
export function useReply<T>(key: string, ask: () => Promise<By<T>>): By<T> | null {
  const [reply, setReply] = useState<{ key: string; got: By<T> } | null>(null);
  useEffect(() => {
    let here = true;
    void ask().then((got) => here && setReply({ key, got }));
    return () => { here = false; };
    // `ask` always belongs to the current key.
  }, [key]); // eslint-disable-line
  return reply?.key === key ? reply.got : null;
}

/** One line about the player, with the reasons behind a tap. */
export function InsightCard({ insight, player, moment, by }: { insight: Insight; player: Player; moment: Moment; by: "AI" | "Code" }) {
  const why = evidenceFor(player, moment).filter((e) => insight.based_on.includes(e.id));
  return <article className="insight"><h2>{insight.title}</h2><p>{insight.text}</p><details><summary>Why?</summary><ul>{why.map((e) => <li key={e.id}>{e.text}</li>)}</ul></details><Who by={by} /></article>;
}

/** What was understood from typed words, in one line to confirm. `use` applies it, and is missing if nothing could be used. */
export type Got = { line: string; use?: () => void; /** Nothing was read, so the line does not claim to have understood. */ unread?: boolean };
/** A box for an answer in the player's own words. Nothing changes until they confirm what was understood. */
export function Own({ hint, read, typed, open: first = Boolean(typed), label = "Type your own answer", yes = "Yes, that’s right", wide, onOpen }: { hint: string; read: (typed: string) => Promise<Got>; typed?: string; open?: boolean; label?: string; yes?: string; /** Looks like one more choice in a list. */ wide?: boolean; onOpen?: () => void }) {
  const id = useId();
  const [open, setOpen] = useState(first);
  const [text, setText] = useState(typed ?? "");
  const [got, setGot] = useState<Got | "waiting" | null>(null);
  const turn = useRef(0);
  const send = async () => {
    const words = text.trim();
    if (!words) return;
    const mine = ++turn.current;
    setGot("waiting");
    const found = await read(words);
    if (mine === turn.current) setGot(found);
  };
  const clear = () => { turn.current++; setGot(null); };
  if (!open) return <button type="button" className={wide ? "option" : "link own"} onClick={() => { setOpen(true); onOpen?.(); }}>{label}</button>;
  return (
    <form className={wide ? "option on typing" : "typing loose"} onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <label htmlFor={id}>In your own words</label>
      <div className="say"><input id={id} className="typed" autoFocus={!typed} autoComplete="off" maxLength={140} value={text} placeholder={hint} onChange={(e) => { setText(e.target.value); clear(); }} />{!got && <button className="primary" disabled={!text.trim()}>Send</button>}</div>
      {!got && <small>English or Hinglish, however you’d say it.</small>}
      {got === "waiting" && <Waiting>Reading your answer</Waiting>}
      {got && got !== "waiting" && (
        <div role="status"><p>{got.use && !got.unread && <b>We understood: </b>}{got.line}</p>
          <div className="nav"><button type="button" onClick={() => { clear(); if (got.use) setText(""); }}>{got.use ? "Not right? Say it again" : "Say it another way"}</button>{got.use && <button type="button" className="primary" onClick={() => { got.use!(); if (!wide) { clear(); setText(""); setOpen(false); } }}>{yes}</button>}</div></div>
      )}
    </form>
  );
}

const UNREAD = "We can’t read typed answers just now, so please use the choices here.";
/** For questions with choices. The closest choice is named, so nothing is matched behind the player's back. */
export function OwnChoice({ topic, hint, advisor, allowed, onPick, unclear, ...rest }: { topic: ReadTopic; hint?: string; advisor: Advisor; /** Choices on offer, if not all of them are. */ allowed?: (option: number) => boolean; onPick: (option: number | null, words: { typed: string; heard: Heard }) => void; /** What happens if nothing matches. Without it, the player is asked again. */ unclear?: string } & Omit<Parameters<typeof Own>[0], "read" | "hint">) {
  const read = async (typed: string): Promise<Got> => {
    const heard = (await advisor.read(topic, typed)).value;
    const option = heard.option !== null && (allowed?.(heard.option) ?? true) ? heard.option : null;
    const use = () => onPick(option, { typed, heard: { ...heard, option } });
    const said = heard === unread ? "" : `${heard.heard.charAt(0).toUpperCase()}${heard.heard.slice(1).replace(/[.\s]+$/, "")}. `;
    if (option !== null) { const label = askedAs(topic).options[option]; return { line: heard.heard === label ? `“${label}”.` : `${said}The closest choice is “${label}”.`, use }; }
    if (unclear !== undefined) return { line: heard !== unread ? `${said}${unclear}` : unclear || unread.heard, use, unread: heard === unread };
    return { line: heard === unread ? UNREAD : `${said}We couldn’t match that to a choice here. Could you put it another way, or tap the closest one?` };
  };
  return <Own {...rest} hint={hint ?? "Jo mann mein hai, likh do"} read={read} />;
}
/** For questions about amounts, shares and dates. */
export function OwnFigures({ topic, hint, advisor, onUse, words = inWords, ...rest }: { topic: FigureTopic; hint: string; advisor: Advisor; onUse: (figures: Figures) => void; words?: (figures: Figures) => string } & Omit<Parameters<typeof Own>[0], "read" | "hint">) {
  const read = async (typed: string): Promise<Got> => {
    const found = await advisor.figures(topic, typed);
    if (!found) return { line: topic === "month" ? "We can’t read that just now, so please change the figures here." : "We can’t read that just now. A plain figure works, such as “50%” or “2 lakh”, or use the controls here." };
    if (!Object.keys(found).length) return { line: "We couldn’t find a figure we can use in that. A rough one is fine." };
    return { line: `${words(found)}.`, use: () => onUse(found) };
  };
  return <Own {...rest} hint={hint} read={read} />;
}

/** Choices to tap, with a box for people whose answer is not there. */
export function Choices({ topic, labels, picked, typed, hint, advisor, onPick, must }: { topic: ReadTopic; labels: readonly string[]; picked: number | null; typed?: string; hint?: string; advisor: Advisor; onPick: (option: number | null, words?: { typed: string; heard: Heard }) => void; /** The plan needs one of the choices. */ must?: boolean }) {
  const [open, setOpen] = useState(Boolean(typed));
  return (
    <div className="choices">
      {labels.map((label, i) => <button key={label} className={picked === i && !open ? "option on" : "option"} onClick={() => onPick(i)}>{label}</button>)}
      <OwnChoice wide topic={topic} hint={hint} typed={typed} advisor={advisor} yes="Yes, go on" onOpen={() => setOpen(true)} onPick={onPick} allowed={(i) => i < labels.length} unclear={must ? undefined : topic.startsWith("prompt") ? "" : "We’ll leave this one out of your plan."} />
    </div>
  );
}

/** Any amount, written the Indian way as you type. */
export function Amount({ id, value, onChange, max = 10_00_00_000 }: { id: string; value: number; onChange: (n: number) => void; max?: number }) {
  return <span className="amount">₹<input id={id} inputMode="numeric" autoComplete="off" value={value ? value.toLocaleString("en-IN") : ""} placeholder="0" onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, ""))))} /></span>;
}
/** Sliders move in even steps of proportion, so small and large amounts are both easy to reach. */
export const toSlide = (n: number, low: number, high: number) => clamp((Math.log(Math.max(n, 1) / low) / Math.log(high / low)) * 1000, 0, 1000);
export const fromSlide = (at: number, low: number, high: number) => { const n = low * (high / low) ** (at / 1000); return roundTo(n, 10 ** Math.max(2, Math.floor(Math.log10(n)) - 1)); };

export function MixBar({ mix, label }: { mix: Mix; label: string }) {
  const empty = mix.equity + mix.debt + mix.gold === 0;
  return <div className="mixbar" role="img" aria-label={`${label}: ${empty ? "nothing invested yet" : PARTS_OF_MIX.map(([k, n]) => `${n} ${mix[k]}%`).join(", ")}`}>{empty ? <span className="none">Nothing invested yet</span> : PARTS_OF_MIX.map(([k]) => mix[k] > 0 && <span key={k} className={k} style={{ flexGrow: mix[k] }}>{mix[k] >= 9 && `${mix[k]}%`}</span>)}</div>;
}
export const Legend = () => <ul className="legend">{PARTS_OF_MIX.map(([k, n]) => <li key={k} className={k}>{n}</li>)}</ul>;
export const range = (low: number, high: number) => (low === high ? shortRupees(low) : `${shortRupees(low)} to ${shortRupees(high)}`);
export const Meter = ({ label, value, low, high }: { label: string; value: number; low: string; high: string }) => <div className="meter"><b>{label}</b><div className="track" role="img" aria-label={`${value} out of 100`}><i style={{ left: `${value}%` }} /></div><small><span>{low}</span><span>{high}</span></small></div>;
