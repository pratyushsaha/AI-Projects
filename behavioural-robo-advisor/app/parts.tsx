"use client";

import { useEffect, useRef, useState } from "react";
import { evidenceFor, type Insight, type Moment } from "../lib/insights";
import { clamp, roundTo, shortRupees } from "../lib/money";
import { type Heard, type ReadTopic, unread } from "../lib/steps";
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

/** Choices to tap, with a box for people whose answer is not there. */
export function Choices({ topic, labels, picked, typed, advisor, onPick }: { topic: ReadTopic; labels: readonly string[]; picked: number | null; typed?: string; advisor: Advisor; onPick: (option: number | null, words?: { typed: string; heard: Heard }) => void }) {
  const [open, setOpen] = useState(Boolean(typed));
  const [text, setText] = useState(typed ?? "");
  const [got, setGot] = useState<Heard | "waiting" | null>(null);
  const send = async () => {
    const words = text.trim();
    if (!words) return;
    setGot("waiting");
    setGot((await advisor.read(topic, words)).value);
  };
  return (
    <div className="choices">
      {labels.map((label, i) => <button key={label} className={picked === i && !open ? "option on" : "option"} onClick={() => onPick(i)}>{label}</button>)}
      {!open ? <button className="option" onClick={() => setOpen(true)}>Something else</button> : (
        <form className="option on typing" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <label htmlFor="typed">Something else</label>
          <div className="say"><input id="typed" autoFocus maxLength={140} value={text} placeholder="Say it in your own words" onChange={(e) => { setText(e.target.value); setGot(null); }} />{!got && <button className="primary" disabled={!text.trim()}>Send</button>}</div>
          {got === "waiting" && <Waiting>Reading your answer</Waiting>}
          {got && got !== "waiting" && <div role="status"><p><b>We understood:</b> {got.heard}{got.option === null && got !== unread && !topic.startsWith("prompt") && " We’ll leave this one out of your plan."}</p><div className="nav"><button type="button" onClick={() => { setGot(null); setText(""); }}>Not right? Say it again</button><button type="button" className="primary" onClick={() => onPick(got.option, { typed: text.trim(), heard: got })}>Yes, go on</button></div></div>}
        </form>
      )}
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
