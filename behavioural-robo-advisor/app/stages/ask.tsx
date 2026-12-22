"use client";

import type { Estimate } from "../../lib/goals";
import { shortRupees } from "../../lib/money";
import { optionsOf, type Topic } from "../../lib/questions";

/** What each lock screen shows. The notifications say how someone earns, so nobody has to. */
const PHONES = [
  { time: "2:14", notes: [["Orders", "New pickup, 1.8 km"], ["Maps", "Turn left at the temple"], ["Wallet", "Today's payout is ready"]] },
  { time: "11:05", notes: [["Payments", "₹340 received"], ["Supplier", "Stock comes at 4"], ["Customer", "Bhaiya, open today?"]] },
  { time: "6:32", notes: [["Bank", "Salary credited"], ["Work group", "Shift changed to 9"], ["Bus", "Yours is 6 min away"]] },
  { time: "10:20", notes: [["Calendar", "Stand-up in 10 min"], ["Mail", "Re: Re: Final_v7"], ["Food", "Your lunch is on its way"]] },
];
const CHARGE = [92, 50, 12, 3];

const LOW = Math.log(10_000);
const HIGH = Math.log(3_00_00_000);
const across = (n: number) => `${Math.min(100, Math.max(0, ((Math.log(Math.max(n, 1)) - LOW) / (HIGH - LOW)) * 100))}%`;

/** The live estimate. The bar narrows with each answer. */
export function RangeBar({ estimate }: { estimate: Estimate }) {
  const left = across(estimate.low);
  return (
    <div className="range" aria-live="polite">
      <p><span>What this could cost you</span> <b>{estimate.low === estimate.high ? shortRupees(estimate.low) : `${shortRupees(estimate.low)} to ${shortRupees(estimate.high)}`}</b></p>
      <div className="range-track" aria-hidden="true"><i style={{ left, width: `calc(${across(estimate.high)} - ${left})` }} /></div>
      <div className="range-ends" aria-hidden="true"><span>₹10,000</span><span>₹3 crore</span></div>
    </div>
  );
}

type Props = { topic: Topic; text: string; why?: string; ai?: boolean; chosen?: number; estimate?: Estimate; onChoose: (option: number) => void; onPreview: (option: number | null) => void };
export default function Ask({ topic, text, why, ai, chosen, estimate, onChoose, onPreview }: Props) {
  const options = optionsOf(topic);
  return (
    <>
      <h1 tabIndex={-1} className="question">{text}</h1>
      {ai && <p className="why"><b className="by AI">AI</b> {why}</p>}
      <div className={`options ${topic === "phone" ? "phones" : ""}`} onPointerLeave={() => onPreview(null)}>
        {options.map((o, i) => (
          <button key={o.label} aria-pressed={chosen === i} onClick={() => onChoose(i)} onPointerEnter={(e) => e.pointerType === "mouse" && onPreview(i)} onFocus={() => onPreview(i)} onBlur={() => onPreview(null)}>
            {topic === "phone" && (
              <span className="phone" aria-hidden="true">
                <span className="clock">{PHONES[i].time}</span>
                {PHONES[i].notes.map(([from, body]) => <span key={from} className="alert"><b>{from}</b>{body}</span>)}
              </span>
            )}
            {topic === "month_end" && <span className="battery" aria-hidden="true"><i className={CHARGE[i] < 20 ? "low" : ""} style={{ width: `${CHARGE[i]}%` }} /></span>}
            <span className="label">{o.label}{o.hint && <small>{o.hint}</small>}</span>
          </button>
        ))}
      </div>
      {estimate && <RangeBar estimate={estimate} />}
    </>
  );
}
