import { useEffect, useState } from "react";
import { peersOf, placeOf, type Scored, UNKNOWN, type Weights } from "../lib/rules";
import type { Deal, Sector, Source, Status } from "../lib/types";

export const SHORT: Record<Sector, string> = {
  "Enterprise software and AI": "Enterprise AI",
  "Energy and climate": "Energy",
  "Industrial and robotics": "Industrial",
  "Semiconductors and electronics": "Semiconductors",
  "Space and defence": "Space",
  Fintech: "Fintech",
  "Health and biotech": "Health",
  Consumer: "Consumer",
  Other: "Other",
};
export const STATUS: Record<Status, string> = { only_their_word: "Only their word", overstated: "Overstated", needs_proof: "Needs proof", understated: "Understated", backed_up: "Backed up" };
/** "1st of 3", among decks in the same sector, country and stage. Null if there is nothing to rank it against. */
export function rank(s: Scored, all: Scored[], w: Weights): string | null {
  const others = peersOf(s, all).length;
  if (!others) return null;
  const n = placeOf(s, all, w);
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end} of ${others + 1}`;
}
/** The AI sometimes ends with a full stop and sometimes not. */
export const sentence = (s: string) => `${s.trim().replace(/\.+$/, "")}.`;
export const percent = (n: number) => Math.round(n * 100);

export const working = (d: Deal) => ({ reading: `Reading ${d.slides.length} slides`, mapping: "Researching the industry", scoring: "Scoring against similar decks", ready: "", failed: "" })[d.step];

/** The time, kept fresh while the page stays open, so a call that has ended shows as done. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

export function Meter({ score }: { score: number | null }) {
  if (score === null) return <span className="unknown" title={`Counts as ${UNKNOWN} until you find out`}>Unknown</span>;
  return (
    <span className="meter" role="img" aria-label={`${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= score ? "on" : ""} />
      ))}
    </span>
  );
}

const web = (url: string) => /^https?:\/\//.test(url);
export const Link = ({ source }: { source: Source }) =>
  web(source.url) ? (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.name}
    </a>
  ) : (
    <>{source.name}</>
  );

export function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
