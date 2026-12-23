"use client";

import { useId, useState } from "react";
import { type Heard, MOST_WORDS, type Which } from "../../lib/listen";
import { FIXED_REPLIES, kindByKeywords } from "../../lib/steps";
import type { Listened } from "../use-advisor";

/** A box for the visitor's own words. */
export function Words({ label, example, action, busy, onSend }: { label: string; example: string; action: string; busy: boolean; onSend: (text: string) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const ready = text.trim().length >= 3 && !busy;
  return (
    <form className="words" onSubmit={(e) => { e.preventDefault(); if (ready) onSend(text.trim()); }}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={2} maxLength={MOST_WORDS} value={text} placeholder={example} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <div className="nav"><button disabled={!ready}>{busy ? "Reading" : action}</button><span className="note">English, Hindi or a mix. Please leave out names.</span></div>
    </form>
  );
}

const EXAMPLE = { short: "My sister's wedding is next year, around 200 people, and Papa is covering half", long: "Apna ghar gaon mein, zameen hai, bas banana hai" };

/** Reads a goal in the visitor's words and shows what was understood. Nothing is used until they agree. */
export function GoalWords({ which, listen, onHear, onUse }: { which: Which; listen: (which: Which, text: string) => Promise<Listened>; onHear: (heard: Heard | null) => void; onUse: (heard: Heard, by: "AI" | "Code") => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Listened | null>(null);
  const [care, setCare] = useState(false);
  const send = async (text: string) => {
    const worried = kindByKeywords(text) === "distress";
    setCare(worried);
    setResult(null);
    onHear(null);
    if (worried) return;
    setBusy(true);
    const heard = await listen(which, text);
    setBusy(false);
    setResult(heard);
    onHear(heard.heard);
  };
  const clear = () => { setResult(null); onHear(null); };
  const heard = result?.heard;
  return (
    <div className="own-words">
      <Words label="Or tell it your way" example={EXAMPLE[which]} action="Read this" busy={busy} onSend={(t) => void send(t)} />
      <div aria-live="polite">
        {care && <p className="aside">{FIXED_REPLIES.distress}</p>}
        {result && !heard && <p className="aside">I could not find a goal in that. Try saying what it is and roughly when, or tap one above.</p>}
        {result && heard && (
          <div className="heard">
            <p><b className={`by ${result.by}`}>{result.by}</b> Here is what I understood:</p>
            <ul>{heard.read.map((r) => <li key={r}>{r}</li>)}</ul>
            {heard.notes.map((n) => <p key={n} className="note">{n}</p>)}
            {result.by === "Code" && <p className="note">{result.rejected ? "The AI's reading could not be used" : "Live AI is not available"}, so this only matched keywords. Please check it.</p>}
            <div className="nav"><button className="primary" onClick={() => onUse(heard, result.by)}>Yes, use this</button><button onClick={clear}>Not quite</button></div>
          </div>
        )}
      </div>
    </div>
  );
}
