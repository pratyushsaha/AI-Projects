"use client";

import { rupees } from "../../lib/money";
import { DRIFT_LIMIT, nextTo, rebalanceExample, swingUnmixed, volatility, type Year } from "../../lib/portfolio";
import { type Assessment, monthlySplit, type Split } from "../../lib/profile";
import type { Mix, Player } from "../../lib/types";
import Frontier from "./frontier";

const PARTS = [["equity", "Broad equity index fund"], ["debt", "Debt index fund"], ["gold", "Gold fund"]] as const;
const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

function Bar({ mix }: { mix: Mix }) {
  return <div className="stack" aria-hidden="true">{PARTS.map(([k]) => mix[k] > 0 && <i key={k} className={k} style={{ flexGrow: mix[k] }} />)}</div>;
}

/** The mix, where each month's money goes, risk against return, and how to keep it balanced. */
export default function Portfolio({ player, a, mix, said, children }: { player: Player; a: Assessment; mix: Mix; said: Mix; children: React.ReactNode }) {
  const { spare, now, later } = monthlySplit(player, mix);
  const { here, there, up } = nextTo(mix);
  const example = rebalanceExample(mix);
  const columns: [string, Split][] = [...(now ? ([["Now", now]] as [string, Split][]) : []), [now ? "Once savings are full" : "Each month", later]];
  const rows: [string, keyof Split, string?][] = [
    ["Emergency savings", "savings"], [`${a.goals.short.name}, in debt funds`, "near"],
    ...PARTS.map(([k, name]): [string, keyof Split, string] => [`${a.goals.long.name}: ${name.toLowerCase()}`, k, k]),
  ];
  return (
    <div className="portfolio">
      <h2>Your portfolio</h2>
      <div className="mix">
        <p>For the long-term goal, {a.goals.long.name.toLowerCase()}:</p>
        <Bar mix={mix} />
        <ul>{PARTS.map(([k, name]) => <li key={k}><i className={k} />{name} <b>{mix[k]}%</b></li>)}</ul>
      </div>

      <h3>Where your money goes each month</h3>
      {spare > 0 ? (
        <table className="split">
          <thead><tr><td />{columns.map(([name]) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>
            {rows.filter(([, k]) => columns.some(([, s]) => s[k] > 0)).map(([name, k, dot]) => <tr key={k}><th scope="row">{dot && <i className={dot} />}{name}</th>{columns.map(([c, s]) => <td key={c}>{s[k] ? rupees(s[k]) : "-"}</td>)}</tr>)}
            <tr className="total"><th scope="row">Left over each month</th>{columns.map(([c]) => <td key={c}>{rupees(spare)}</td>)}</tr>
          </tbody>
        </table>
      ) : <p>Nothing is left over each month yet, so there is nothing to split. The mix above is for when there is.</p>}

      <h3>Risk against return</h3>
      <p>Each point on the curve is the best return you can expect for that much risk. This is modern portfolio theory. Equity, debt and gold rise and fall at different times, so together they are calmer: your mix typically swings {percent(volatility(mix))} a year, and it would swing {percent(swingUnmixed(mix))} if they all moved together.</p>
      <Frontier key={mix.equity} mix={mix} said={said} />
      <p>For every ₹1,00,000 invested:</p>
      <div className="steps">
        <Step name="Your mix" year={here} mine />
        <Step name={up ? "One step up the curve" : "One step down the curve"} year={there} />
      </div>
      <div aria-live="polite">{children}</div>
      <p className="note">These use assumed returns and are not forecasts. A bad year means about 1 in 20, and a crash can be worse.</p>

      <h3>Keeping it balanced</h3>
      <p>Say you have ₹1,00,000 in this mix and equity has a good run. It is now {rupees(example.total)}, and equity has grown from {mix.equity}% to {example.drifted.equity}% of it. You are taking more risk than you chose.</p>
      <div className="drift">
        <div><p>After the good run</p><Bar mix={example.drifted} /><p className="note">{words(example.drifted)}</p></div>
        <div><p>Back in balance</p><Bar mix={mix} /><p className="note">{words(mix)}</p></div>
      </div>
      <ol className="todo">
        <li><b>First, use new money.</b> Send each month&apos;s savings to whichever part has fallen behind.</li>
        <li><b>Still more than {DRIFT_LIMIT} points off? Then sell a little.</b> Here, move {rupees(example.sell)} out of equity: {rupees(example.toDebt)} to debt{example.toGold > 0 && <> and {rupees(example.toGold)} to gold</>}.</li>
      </ol>
    </div>
  );
}
const words = (m: Mix) => `${m.equity}% equity, ${m.debt}% debt, ${m.gold}% gold`;

function Step({ name, year, mine }: { name: string; year: Year; mine?: boolean }) {
  return (
    <div className={mine ? "mine" : ""}>
      <h4>{name}</h4>
      <p>{words(year.mix)}</p>
      <dl className="figures">
        <div><dt>A typical year might add</dt><dd className="up">{rupees(year.typical)}</dd></div>
        <div><dt>A bad year could {year.bad > 0 ? "lose" : "still add"}</dt><dd className={year.bad > 0 ? "down" : "up"}>{rupees(Math.abs(year.bad))}</dd></div>
      </dl>
    </div>
  );
}
