import type { Household } from "../../lib/household";
import { rupees } from "../../lib/money";
import type { Life } from "../../lib/simulate";
import { CATEGORIES, type Habits, habitsAfter, type Split, splitSpending } from "../../lib/spending";

function Bars({ split }: { split: Split }) {
  const most = Math.max(...Object.values(split));
  return (
    <ul>
      {CATEGORIES.map((c) => <li key={c.id}><span>{c.name}</span><i style={{ width: `${(split[c.id] / most) * 100}%` }} /><span>{rupees(split[c.id])}</span></li>)}
    </ul>
  );
}

/** This month's spending, and how much the data so far can say. */
export function SpendingMonth({ split, habits, decisions }: { split: Split; habits: Habits; decisions: number }) {
  return (
    <div className="spend">
      <h2><span>Spent this month</span><span>{rupees(Object.values(split).reduce((a, b) => a + b, 0))}</span></h2>
      <Bars split={split} />
      <p className="note">
        {habits.margin === null ? "Too early to describe the spending habits." : `Spending habits: ${habits.confidence.toLowerCase()} confidence. About ${Math.round(habits.flexible)}% is flexible, give or take ${habits.margin.toFixed(1)} points.`} Risk habits: {decisions} of 6 decisions seen.
      </p>
    </div>
  );
}

/** What ten years of spending data could tell an adviser or a lender. */
export function SpendingProfile({ life, household, seed }: { life: Life; household: Household; seed: number }) {
  const splits = splitSpending(life.months, seed);
  const year = splits.slice(0, 12);
  const average = Object.fromEntries(CATEGORIES.map((c) => [c.id, year.reduce((sum, s) => sum + s[c.id], 0) / year.length])) as Split;
  const first = habitsAfter(year);
  const needs = CATEGORIES.filter((c) => !c.flexible).reduce((sum, c) => sum + average[c.id], 0) + household.emi;
  return (
    <div className="profile">
      <h2>What the spending showed</h2>
      <div className="uses">
        <div className="spend">
          <h3>Average month in year 1</h3>
          <Bars split={average} />
        </div>
        <table>
          <caption>Confidence grows with more months</caption>
          <thead><tr><th scope="col">Data seen</th><th scope="col">Flexible spending</th><th scope="col">Confidence</th></tr></thead>
          <tbody>
            {[6, 12, 36, 120].map((n) => {
              const h = habitsAfter(splits.slice(0, n));
              return <tr key={n}><th scope="row">{n} months</th><td>{Math.round(h.flexible)}% ± {h.margin!.toFixed(1)}</td><td>{h.confidence}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <div className="uses">
        <div><h3>For asset management</h3><p>Needs and EMIs came to about {rupees(needs)} a month, and {Math.round(first.flexible)}% of spending was flexible. An adviser could size the emergency fund from real needs and see how much more could be invested.</p></div>
        <div><h3>For a credit score</h3><p>Spending that stays steady and leaves room for EMIs may point to lower risk. That link has to be tested against real repayments before anyone relies on it.</p></div>
      </div>
      <p className="note">Confidence stays low until a full year has been seen, because festivals and other yearly costs change the picture.</p>
      <p className="note">These figures are simulated. In India, real bank data can be shared through RBI-regulated Account Aggregators. The customer must agree, the consent names the purpose, and it can be withdrawn. Only firms regulated by a financial regulator can receive the data, and they would still have to sort transactions into categories themselves.</p>
    </div>
  );
}
