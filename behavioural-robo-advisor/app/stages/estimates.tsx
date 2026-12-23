"use client";

import { type Estimate, SOURCES } from "../../lib/goals";
import type { Household } from "../../lib/household";
import { duration, rupees, shortRupees } from "../../lib/money";
import { monthlyNeeded } from "../../lib/profile";
import { optionsOf, type Topic } from "../../lib/questions";
import type { Signals } from "../../lib/signals";
import type { Answer, Details } from "../../lib/types";

const DEBT_ONLY = { equity: 0, debt: 100, gold: 0 };
const MIDDLE = { equity: 45, debt: 40, gold: 15 };

/** One bar that splits a month's income, so the parts can be seen to add up. */
export function MonthBar({ income, spending, loans }: { income: number; spending: number; loans: number }) {
  const left = income - spending - loans;
  const parts = [["spending", "Spending", spending], ["loans", "Loan EMI", loans], ["left", "Left over", Math.max(0, left)]] as const;
  return (
    <div className="month">
      <p className="month-in"><span>Comes in each month</span><b>{rupees(income)}</b></p>
      <div className="stack" aria-hidden="true">{parts.map(([k, , n]) => n > 0 && <i key={k} className={k} style={{ flexGrow: n }} />)}</div>
      <dl className="sum">
        {parts.map(([k, name], i) => <div key={k}><dt><i className={k} />{name}</dt><dd>{i > 0 && <span>+ </span>}{rupees([spending, loans, left][i])}</dd></div>)}
        <div className="total"><dt>Adds up to</dt><dd>= {rupees(income)}</dd></div>
      </dl>
    </div>
  );
}

/** Shows what the code took from each answer, once the section is over, with a way to correct it. */
export function Reads({ topics, answers, details = {}, onChange }: { topics: readonly Topic[]; answers: readonly Answer[]; details?: Details["short"]; onChange: (topic: Topic) => void }) {
  const named = details.budget ?? details.price;
  const exact: Partial<Record<Topic, string>> = { ...(details.guests && { wedding_guests: `about ${details.guests.toLocaleString("en-IN")} guests, as you said` }), ...(details.share && { wedding_share: `you pay ${details.share}%, as you said` }) };
  return (
    <div className="reads">
      <h2>What we read between the lines</h2>
      <ul>
        {topics.flatMap((topic) => {
          const option = answers.find((a) => a.topic === topic)?.option;
          if (option === undefined) return [];
          const reads = exact[topic] ?? optionsOf(topic)[option].reads!;
          return [<li key={topic}><span>{optionsOf(topic)[option].label}</span><b>{reads}</b><button onClick={() => onChange(topic)} aria-label={`Change: ${reads}`}>Change</button></li>];
        })}
      </ul>
      {named && <p className="note">You named an amount, so we started from {named >= 1_00_000 ? shortRupees(named) : rupees(named)}.</p>}
    </div>
  );
}

function Nudge({ id, label, low, high, value, onChange }: { id: string; label: string; low: string; high: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="nudge">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={-4} max={4} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <div aria-hidden="true"><span>{low}</span><span>{high}</span></div>
    </div>
  );
}

export function MonthCheck({ household, nudge, onNudge, children }: { household: Household; nudge: number; onNudge: (n: number) => void; children: React.ReactNode }) {
  return (
    <>
      <h1 tabIndex={-1}>Is this close to a month in your life?</h1>
      <p>Nobody asked for your salary. This is a guess from four taps, using published pay figures. If it feels off, slide it.</p>
      <MonthBar income={household.income} spending={household.expenses} loans={household.emi} />
      <p className="aside"><b>{rupees(household.savings)}</b> is already saved from earlier months, so it is not part of this sum.{household.loan > 0 && <> The EMI is for a loan of <b>{rupees(household.loan)}</b>.</>}</p>
      <Nudge id="income" label="Adjust the income" low="We earn less" high="We earn more" value={nudge} onChange={onNudge} />
      {children}
    </>
  );
}

export function CostCheck({ estimate, household, which, nudge, onNudge, children }: { children: React.ReactNode; estimate: Estimate; household: Household; which: "short" | "long"; nudge: number; onNudge: (n: number) => void }) {
  const source = SOURCES[estimate.source];
  const spare = household.income - household.expenses - household.emi;
  const needed = Math.round(monthlyNeeded(estimate.target, estimate.months, which === "short" ? DEBT_ONLY : MIDDLE) / 100) * 100;
  return (
    <>
      <h1 tabIndex={-1}>Does {rupees(estimate.today)} sound right for {estimate.title}?</h1>
      <Nudge id={`${which}-cost`} label="Adjust the amount" low="Smaller than that" high="Bigger than that" value={nudge} onChange={onNudge} />
      <dl className="figures">
        <div><dt>At today&apos;s prices</dt><dd>{rupees(estimate.today)}</dd></div>
        <div><dt>In {duration(estimate.months)}, with prices rising</dt><dd>{rupees(estimate.target)}</dd></div>
        <div><dt>To save each month, roughly</dt><dd>{rupees(needed)}</dd></div>
        <div><dt>Left over in your month today</dt><dd>{rupees(spare)}</dd></div>
      </dl>
      {needed > spare && <p className="aside">That is more than what is left over today. You can keep the dream as it is, and the plan will show how far the money gets.</p>}
      {children}
      <p className="note">{source.text}{source.url && <> <a href={source.url} target="_blank" rel="noreferrer">See the source</a></>}</p>
    </>
  );
}

const onTime = (days: number[]) => days.filter((d) => d === 0).length;
/** What a phone could say about money habits, if its owner agreed. All of it is simulated. */
export function PhoneSignals({ signals, uneven, months }: { signals: Signals; uneven: boolean; months: number }) {
  const most = Math.max(...signals.income);
  return (
    <>
      <h1 tabIndex={-1}>What could a phone add, if you said yes?</h1>
      <p>Many people have no credit history, but their phone already shows regular habits. We made up 12 months of data for the life you just described. Nothing was read from your phone.</p>
      <div className="signals">
        <div>
          <h2>Money coming in</h2>
          <div className="columns" role="img" aria-label={`Twelve months of income. It moves about ${signals.unevenness}% from month to month.`}>{signals.income.map((n, i) => <i key={i} style={{ height: `${(n / most) * 100}%` }} />)}</div>
          <p>{signals.unevenness === 0 ? "The same every month" : `Moves about ${signals.unevenness}% from month to month`}</p>
        </div>
        {([["Phone recharge", signals.recharge], ["Power bill", signals.bill]] as const).map(([name, days]) => (
          <div key={name}>
            <h2>{name}</h2>
            <div className="dots" aria-hidden="true">{days.map((d, i) => <i key={i} className={d ? "late" : ""}>{d ? d : ""}</i>)}</div>
            <p>On time in {onTime(days)} of 12 months</p>
          </div>
        ))}
        <div>
          <h2>Time on the phone</h2>
          <ul>{signals.apps.map((a) => <li key={a.name}><span>{a.name}</span><i style={{ width: `${a.share}%` }} /></li>)}</ul>
          <p>Pays by UPI on {signals.upiDays} days a month</p>
        </div>
      </div>
      <p className="aside"><b>What we use it for:</b> {uneven ? `your income goes up and down, so the plan keeps ${months} months of spending in savings, and not 3.` : `your income is steady, so it does not change the plan. An uneven one would raise the emergency fund to 6 months.`} Late bills and app use change nothing here, because they would need testing first.</p>
    </>
  );
}
