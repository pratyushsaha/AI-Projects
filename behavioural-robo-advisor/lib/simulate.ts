/** Ten years of a made-up household's money, one month at a time. */
import { type Goal, type Household, LOAN_RATE } from "./household";
import { normal, random } from "./random";
import type { Decisions, EventId, Mix } from "./types";

export const MONTHS = 120;
/** Assumptions, not forecasts. */
export const YEARLY = { equity: 0.11, debt: 0.065, gold: 0.07, cash: 0.035 } as const;
export const DRIFT_LIMIT = 5;
const ASSETS = ["equity", "debt", "gold"] as const;

export const EVENTS: { id: EventId; month: number }[] = [
  { id: "bonus", month: 11 },
  { id: "tip", month: 22 },
  { id: "crash", month: 35 },
  { id: "medical", month: 52 },
  { id: "delay", month: 70 },
  { id: "boom", month: 92 },
];
/** The choice that sticks to the plan. Every other choice is measured against it. */
export const STEADY = { bonus: "invest", tip: "ignore", crash: "hold", medical: "cash", delay: "cash", boom: "rebalance" } as const satisfies Decisions;

export type Strategy = {
  long: Mix;
  /** The mix for the short-term goal's money. */
  short: Mix;
  /** Months of spending to hold in savings before investing. */
  emergencyMonths: number;
  /** Share of new investments that goes to the short-term goal until it is due. */
  shortShare: number;
  /** Share of each bonus used to pay the loan early. */
  bonusToLoan: number;
};
export type Month = { month: number; income: number; spending: number; cash: number; short: number; long: number; equityShare: number; debts: number; worth: number; notes: string[] };
export type Life = { months: Month[]; waitingFor: EventId | null; equityFall: number; shortPaid: number | null; worth: number; longPot: number; sales: number; topUps: number };

type Pot = Record<(typeof ASSETS)[number], number>;
const total = (pot: Pot) => pot.equity + pot.debt + pot.gold;

/** Monthly returns. The crash and the boom always come; the speed of the recovery and the later correction depend on the seed. */
export function market(seed: number) {
  const next = random(seed, "market");
  const quickRecovery = next() < 0.6;
  const correction = next() < 0.6;
  const tipWins = next() < 0.25;
  const months = Array.from({ length: MONTHS }, (_, m) => {
    let equity = YEARLY.equity / 12 + normal(next) * 0.035;
    const debt = YEARLY.debt / 12 + normal(next) * 0.005;
    let gold = YEARLY.gold / 12 + normal(next) * 0.03;
    if (m >= 32 && m < 35) {
      equity = [-0.12, -0.14, -0.1][m - 32];
      gold = 0.02;
    } else if (m >= 35 && m < 59) equity = (quickRecovery ? 0.02 : 0.008) + normal(next) * 0.02;
    else if (m >= 80 && m < 92) equity = 0.028 + normal(next) * 0.012;
    else if (correction && m >= 95 && m < 99) equity = -0.055;
    return { equity, debt, gold };
  });
  return { months, tipWins, quickRecovery, correction };
}

/** Runs until the first event with no decision, or to the end. Always restarts from month 0, so any choice can be swapped and replayed. */
export function simulate(household: Household, goals: { short: Goal; long: Goal }, strategy: Strategy, decisions: Decisions, seed: number): Life {
  const returns = market(seed);
  const wobble = random(seed, "spending");
  const long: Pot = { equity: 0, debt: 0, gold: 0 };
  const short: Pot = { equity: 0, debt: 0, gold: 0 };
  let cash = household.savings;
  let loan = household.loan;
  let newDebt = 0;
  let tip = 0;
  let salaryOwed = 0;
  let shortPaid: number | null = null;
  let sales = 0;
  let topUps = 0;
  let peak = 1;
  let level = 1;
  let longMix = strategy.long;
  let outUntil = -1;
  let pausedUntil = -1;
  let rebalancing = true;
  let lastTarget = strategy.long;
  let waiting = 0;
  const months: Month[] = [];
  const done = (waitingFor: EventId | null): Life => ({ months, waitingFor, equityFall: 1 - level / peak, shortPaid, worth: months.at(-1)?.worth ?? household.savings - household.loan, longPot: total(long), sales, topUps });

  const buy = (pot: Pot, mix: Mix, amount: number) => {
    // New money goes to whatever is furthest behind, so selling is rarely needed.
    const after = total(pot) + amount;
    const behind = ASSETS.map((a) => Math.max(0, (after * mix[a]) / 100 - pot[a]));
    const sum = behind.reduce((x, y) => x + y, 0);
    ASSETS.forEach((a, i) => (pot[a] += sum > 0 ? (amount * behind[i]) / sum : (amount * mix[a]) / 100));
    topUps++;
  };
  const sell = (amount: number) => {
    let left = amount;
    for (const pot of [long, short]) {
      const size = total(pot);
      const take = Math.min(left, size);
      if (take <= 0) continue;
      for (const a of ASSETS) pot[a] *= 1 - take / size;
      left -= take;
    }
    return amount - left;
  };

  for (let m = 0; m < MONTHS; m++) {
    const notes: string[] = [];
    const year = Math.floor(m / 12);
    const salary = household.salary * 1.06 ** year;
    const usual = household.expenses * 1.05 ** year;
    const event = EVENTS.find((e) => e.month === m)?.id;
    if (event && !decisions[event]) return done(event);

    let income = salary;
    let spending = usual * (0.93 + wobble() * 0.14) * (m % 12 === 6 ? 1.25 : 1);
    if (m % 12 === 6) notes.push("Festival month");
    let invest = 0;

    const bonusSize = wobble();
    if (m % 12 === 11) {
      const bonus = salary * household.bonusMonths * (0.7 + bonusSize * 0.6);
      notes.push("Yearly bonus");
      const use = m === 11 ? decisions.bonus : "invest";
      if (use === "spend") spending += bonus;
      income += bonus;
      if (use === "prepay") {
        const paid = Math.min(loan, bonus);
        loan -= paid;
        cash += bonus - paid;
        income -= bonus;
      } else if (use === "save") {
        cash += bonus;
        income -= bonus;
      } else if (use === "invest" && strategy.bonusToLoan > 0) {
        const paid = Math.min(loan, bonus * strategy.bonusToLoan);
        loan -= paid;
        income -= paid;
      }
    }
    if (event === "tip" && decisions.tip !== "ignore") {
      const wanted = salary * (decisions.tip === "big" ? 3 : 0.5);
      const fromCash = Math.min(cash, wanted);
      cash -= fromCash;
      tip = fromCash + sell(wanted - fromCash);
    }
    if (m === 30 && tip > 0) {
      cash += tip * (returns.tipWins ? 1.8 : 0.3);
      notes.push(returns.tipWins ? "The hot tip paid off" : "The hot tip collapsed");
      tip = 0;
    }
    if (event === "crash") {
      if (decisions.crash === "sell") outUntil = m + 18;
      if (decisions.crash === "pause") pausedUntil = m + 12;
      if (decisions.crash === "buy") {
        const spare = Math.max(0, cash - usual) / 2;
        cash -= spare;
        long.equity += spare;
      }
    }
    if (event === "medical") {
      const bill = usual * 3;
      notes.push("Medical bill");
      if (decisions.medical === "loan") newDebt += bill;
      else if (decisions.medical === "sell") cash += sell(bill) - bill;
      else cash -= bill;
    }
    if (m === 70 || m === 71) {
      income -= salary;
      salaryOwed += salary;
      notes.push("Salary is late");
      const gap = spending + Math.min(household.emi, loan);
      if (decisions.delay === "card") {
        newDebt += gap;
        cash += gap;
      } else if (decisions.delay === "sell") cash += sell(gap);
    }
    if (m === 72) {
      cash += salaryOwed;
      if (decisions.delay === "card") {
        // Card interest at 3.5% a month until the late salary arrives.
        const repay = Math.min(newDebt, cash);
        cash -= repay;
        newDebt -= repay;
      }
      salaryOwed = 0;
    }
    if (event === "boom") {
      if (decisions.boom === "all_in") longMix = { equity: 100, debt: 0, gold: 0 };
      if (decisions.boom === "leave") rebalancing = false;
    }

    // Loans.
    if (loan > 0) {
      loan *= 1 + LOAN_RATE / 12;
      const paid = Math.min(household.emi, loan);
      loan -= paid;
      income -= paid;
      if (loan < 1) {
        loan = 0;
        notes.push("Loan cleared");
      }
    }
    if (newDebt > 0) {
      newDebt *= 1 + (decisions.delay === "card" && m >= 70 && m <= 72 ? 0.035 : 0.16 / 12);
      const paid = Math.min(newDebt, usual / 8);
      newDebt -= paid;
      income -= paid;
    }

    // Money left over is saved first, then invested.
    const left = income - spending;
    if (left < 0) cash += left;
    else {
      const need = Math.max(0, strategy.emergencyMonths * (usual + (loan > 0 ? household.emi : 0)) - cash);
      const kept = Math.min(left, need);
      cash += kept;
      invest = left - kept;
      if (m < pausedUntil) {
        cash += invest;
        waiting += invest;
        invest = 0;
      } else if (waiting > 0) {
        // The paused money goes in once investing restarts.
        const back = Math.min(waiting, Math.max(0, cash));
        cash -= back;
        invest += back;
        waiting = 0;
      }
    }
    if (cash < 0) {
      cash += sell(-cash);
      if (cash < 0) {
        newDebt -= cash;
        cash = 0;
        notes.push("Had to borrow");
      } else notes.push("Had to sell investments");
    }
    const target = m < outUntil ? { equity: 0, debt: 100, gold: 0 } : longMix;
    if (invest > 0) {
      const toShort = shortPaid === null ? Math.min(invest * strategy.shortShare, Math.max(0, goals.short.target - total(short))) : 0;
      if (toShort > 0) buy(short, strategy.short, toShort);
      if (invest - toShort > 0) buy(long, target, invest - toShort);
    }

    // Selling to rebalance comes last, and only once the mix has drifted more than 5 points.
    const size = total(long);
    const drifted = size > 0 && ASSETS.some((a) => Math.abs((long[a] / size) * 100 - target[a]) > DRIFT_LIMIT);
    if (drifted && rebalancing) {
      for (const a of ASSETS) long[a] = (size * target[a]) / 100;
      sales++;
      // Switching to a different mix is the player's own choice, not drift.
      if (target.equity === lastTarget.equity) notes.push("Rebalanced");
    }
    lastTarget = target;

    // Markets move.
    const r = returns.months[m];
    for (const pot of [long, short]) for (const a of ASSETS) pot[a] *= 1 + r[a];
    cash *= 1 + YEARLY.cash / 12;
    level *= 1 + r.equity;
    peak = Math.max(peak, level);

    if (m + 1 === goals.short.months) {
      const pot = total(short);
      shortPaid = Math.min(pot, goals.short.target);
      const over = pot - shortPaid;
      for (const a of ASSETS) short[a] = 0;
      cash += over;
      notes.push(`${goals.short.name} goal date, with ${Math.round((shortPaid / goals.short.target) * 100)}% of the money ready`);
    }
    const debts = loan + newDebt;
    months.push({
      month: m, income, spending, cash, short: shortPaid ?? total(short), long: total(long),
      equityShare: total(long) > 0 ? (long.equity / total(long)) * 100 : 0,
      debts, worth: cash + total(short) + total(long) + tip + salaryOwed + (shortPaid ?? 0) - debts, notes,
    });
  }
  return done(null);
}
