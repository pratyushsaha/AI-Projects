"use client";

import { useEffect, useRef, useState } from "react";
import type { Trace } from "../lib/types";

export type Entry = Trace & { part: string };
const MEANING = { AI: "picks and writes", Code: "works out numbers", Rule: "allows or blocks" };

/** Shows who did what: the AI, the code or a rule. */
export default function Panel({ entries, thinking }: { entries: Entry[]; thinking: boolean }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [entries.length, thinking, open]);

  return (
    <aside className={`panel${open ? " open" : ""}`} aria-label="Behind the scenes">
      <button className="panel-toggle" aria-expanded={open} aria-controls="panel-body" onClick={() => setOpen(!open)}>
        <span>Behind the scenes</span>
        <span>{open ? "Close" : thinking ? "AI is working" : entries.length === 1 ? "1 step" : `${entries.length} steps`}</span>
      </button>
      <div id="panel-body" className="panel-body">
        <h2>Behind the scenes</h2>
        <ul className="key">
          {(Object.keys(MEANING) as (keyof typeof MEANING)[]).map((k) => (
            <li key={k}><b className={`by ${k}`}>{k}</b> {MEANING[k]}</li>
          ))}
        </ul>
        <ol ref={list} tabIndex={0} aria-label="Steps so far">
          {entries.length === 0 && <li className="empty">Each step appears here as you play.</li>}
          {entries.map((e, i) => (
            <li key={i}>
              {entries[i - 1]?.part !== e.part && <h3>{e.part}</h3>}
              <p><b className={`by ${e.by}`}>{e.by}</b> {e.text}</p>
            </li>
          ))}
          {thinking && <li className="thinking"><p><b className="by AI">AI</b> Working on it</p></li>}
        </ol>
      </div>
    </aside>
  );
}
