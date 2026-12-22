/** Ten years of a made-up household's money, one month at a time. */
import { type Goal, type Household, LOAN_RATE } from "./household";
import { CORRELATION, RETURN, SPREAD } from "./portfolio";
import { normal, random } from "./random";
import type { Decisions, EventId, Mix } from "./types";

export const MONTHS = 120;
/** Yearly interest on a savings account and on a new personal loan. Assumptions. */
const CASH = 0.035;
const NEW_LOAN = 0.18;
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
/** `income - spending - loans = left` holds in every month. `added` is what went into each pot, or came out if it is negative. */
export type Month = { month: number; income: number; spending: number; loans: number; left: number; added: { short: number; long: number }; cash: number; short: number; long: number; equityShare: number; debts: number; worth: number; notes: string[] };
export type Life = { months: Month[]; waitingFor: EventId | null; equityFall: number; shortPaid: number | null; worth: number; longPot: number; sales: number; topUps: number };

type Pot = Record<(typeof ASSETS)[number], number>;
const total = (pot: Pot) => pot.equity + pot.debt + pot.gold;

/** Turns three separate random numbers into three that move together the way equity, debt and gold have (a Cholesky factor). */
const L21 = CORRELATION.equity.debt;
const L22 = Math.sqrt(1 - L21 ** 2);
const L31 = CORRELATION.equity.gold;
const L32 = (CORRELATION.debt.gold - L31 * L21) / L22;
const L33 = Math.sqrt(1 - L31 ** 2 - L32 ** 2);
const monthly = (asset: keyof typeof RETURN, z: number) => RETURN[asset] / 12 + (SPREAD[asset] / Math.sqrt(12)) * z;

/** Monthly returns, using the same averages and spreads as the fund mix. The crash and the boom always come; the speed of the recovery and the later correction depend on the seed. */
export function market(seed: number) {
  const next = random(seed, "market");
  const quickRecovery = next() < 0.6;
  const correction = next() < 0.6;
  const tipWins = next() < 0.25;
  const months = Array.from({ length: MONTHS }, (_, m) => {
    const [a, b, c] = [normal(next), normal(next), normal(next)];
    let equity = monthly("equity", a);
    const debt = monthly("debt", L21 * a + L22 * b);
    let gold = monthly("gold", L31 * a + L32 * b + L33 * c);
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
  const swings = random(seed, "income");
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

  let added = { short: 0, long: 0 };
  const buy = (pot: Pot, mix: Mix, amount: number) => {
    // New money goes to whatever is furthest behind, so selling is rarely needed.
    const after = total(pot) + amount;
    const behind = ASSETS.map((a) => Math.max(0, (after * mix[a]) / 100 - pot[a]));
    const sum = behind.reduce((x, y) => x + y, 0);
    ASSETS.forEach((a, i) => (pot[a] += sum > 0 ? (amount * behind[i]) / sum : (amount * mix[a]) / 100));
    added[pot === short ? "short" : "long"] += amount;
    topUps++;
  };
  const sell = (amount: number) => {
    let left = amount;
    for (const pot of [long, short]) {
      const size = total(pot);
      const take = Math.min(left, size);
      if (take <= 0) continue;
      for (const a of ASSETS) pot[a] *= 1 - take / size;
      added[pot === short ? "short" : "long"] -= take;
      left -= take;
    }
    return amount - left;
  };

  for (let m = 0; m < MONTHS; m++) {
    const notes: string[] = [];
    added = { short: 0, long: 0 };
    if (m === 0 && strategy.emergencyMonths > 0) {
      // Savings beyond the emergency fund go to work straight away.
      const extra = Math.max(0, cash - strategy.emergencyMonths * (household.expenses + household.emi));
      const toShort = Math.min(extra, goals.short.target);
      if (toShort > 0) buy(short, strategy.short, toShort);
      if (extra > toShort) buy(long, strategy.long, extra - toShort);
      cash -= extra;
    }
    const year = Math.floor(m / 12);
    const salary = household.income * 1.06 ** year * (1 + household.swing * (2 * swings() - 1));
    const usual = household.expenses * 1.05 ** year;
    const event = EVENTS.find((e) => e.month === m)?.id;
    if (event && !decisions[event]) return done(event);

    let income = salary;
    let spending = usual * (0.93 + wobble() * 0.14) * (m % 12 === 6 ? 1.25 : 1);
    if (m % 12 === 6) notes.push("Festival month");
    /** Loan payments this month, and money already promised to savings. */
    let loans = 0;
    let reserved = 0;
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
        loans += paid;
        reserved += bonus - paid;
      } else if (use === "save") reserved += bonus;
      else if (use === "invest" && strategy.bonusToLoan > 0) {
        const paid = Math.min(loan, bonus * strategy.bonusToLoan);
        loan -= paid;
        loans += paid;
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
        added.long += spare;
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
      notes.push("Pay is late");
      const gap = spending + Math.min(household.emi, loan);
      if (decisions.delay === "card") {
        newDebt += gap;
        cash += gap;
      } else if (decisions.delay === "sell") cash += sell(gap);
    }
    if (m === 72) {
      // Card interest runs at 3.5% a month until the late pay arrives.
      const repay = decisions.delay === "card" ? Math.min(newDebt, salaryOwed) : 0;
      newDebt -= repay;
      loans += repay;
      income += salaryOwed;
      reserved += salaryOwed - repay;
      notes.push("The late pay arrived");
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
      loans += paid;
      if (loan < 1) {
        loan = 0;
        notes.push("Loan cleared");
      }
    }
    if (newDebt > 0) {
      newDebt *= 1 + (decisions.delay === "card" && m >= 70 && m <= 72 ? 0.035 : NEW_LOAN / 12);
      const paid = Math.min(newDebt, usual / 8);
      newDebt -= paid;
      loans += paid;
    }

    // Money left over is saved first, then invested.
    const left = income - spending - loans;
    const free = left - reserved;
    cash += reserved;
    const oneMonth = usual + (loan > 0 ? household.emi : 0);
    if (free < 0) cash += free;
    else {
      const need = Math.max(0, strategy.emergencyMonths * oneMonth - cash);
      if (need > 0 && cash > oneMonth && shortPaid === null) {
        // With one month saved, half goes on building the emergency fund and half to the goal that is due soon.
        const toShort = Math.min(free / 2, Math.max(0, goals.short.target - total(short)));
        if (toShort > 0) buy(short, strategy.short, toShort);
        cash += free - toShort;
      } else {
        const kept = Math.min(free, need);
        cash += kept;
        invest = free - kept;
      }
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
    cash *= 1 + CASH / 12;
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
      month: m, income, spending, loans, left, added, cash, short: shortPaid ?? total(short), long: total(long),
      equityShare: total(long) > 0 ? (long.equity / total(long)) * 100 : 0,
      debts, worth: cash + total(short) + total(long) + tip + salaryOwed + (shortPaid ?? 0) - debts, notes,
    });
  }
  return done(null);
}
