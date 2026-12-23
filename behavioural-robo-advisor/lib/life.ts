/**
 * "Life happens": two years with the suggested portfolio. Each event changes the money, and the player sees the portfolio respond.
 * The market path is scripted, so everyone meets a sharp rise and a sharp fall.
 */
import { moneyOf } from "./household";
import { clamp, roundTo, rupees, shortRupees } from "./money";
import { DRIFT_LIMIT, RETURN } from "./portfolio";
import { assess } from "./profile";
import type { EventId, Life, Mix, Player } from "./types";

export const MONTHS = 24;
export const EVENTS: readonly { id: EventId; month: number }[] = [{ id: "bonus", month: 3 }, { id: "overspend", month: 6 }, { id: "rally", month: 10 }, { id: "medical", month: 14 }, { id: "crash", month: 19 }];
/** Shares gain 45% in the four months to month 10, and lose 38% in the three months to month 19, about as much as Indian shares fell in early 2020. */
const SHARES: Record<number, number> = { 7: 0.11, 8: 0.09, 9: 0.1, 10: 0.09, 17: -0.12, 18: -0.14, 19: -0.18 };
export const RALLY = 0.45;
export const CRASH = 0.38;
const CARD_INTEREST = 0.035;
const LOAN_INTEREST = 0.14;

type Asset = keyof Mix;
type Holding = Record<Asset, number>;
export type State = { month: number; safety: number; holding: Holding; /** A bill still to be paid off from monthly savings. */ owed: number };
export type Frame = {
  id: EventId; month: number;
  /** The rupees in question: the bonus, the bill, or what shares gained or lost. */
  amount: number;
  before: State; after: State | null;
  /** What changed because of the choice, in short lines. */
  moves: string[];
};
const total = (h: Holding) => h.equity + h.debt + h.gold;
export const mixOf = (h: Holding): Mix => {
  const sum = total(h);
  if (sum < 1) return { equity: 0, debt: 0, gold: 0 };
  const [equity, gold] = [Math.round((h.equity / sum) * 100), Math.round((h.gold / sum) * 100)];
  return { equity, gold, debt: 100 - equity - gold };
};
export const invested = (s: State) => total(s.holding);
export const worthOf = (s: State) => total(s.holding) + s.safety - s.owed;
export const ASSET_NAME: Record<Asset, string> = { equity: "shares", debt: "deposits", gold: "gold" };
const neat = (n: number) => (n >= 1_00_000 ? shortRupees(n) : rupees(roundTo(n, n >= 10_000 ? 500 : 100)));
const list = (parts: readonly string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** Puts new money into whichever part is furthest behind its target. Changes the holding. */
function topUp(h: Holding, mix: Mix, money: number): Asset[] {
  const after = total(h) + money;
  const behind = (["equity", "debt", "gold"] as const).map((a) => ({ a, gap: Math.max(0, (after * mix[a]) / 100 - h[a]) }));
  const gaps = behind.reduce((sum, b) => sum + b.gap, 0) || 1;
  behind.forEach(({ a, gap }) => (h[a] += (money * gap) / gaps));
  return behind.filter((b) => b.gap / gaps > 0.1).sort((x, y) => y.gap - x.gap).map((b) => b.a);
}
/** Selling comes last, once a part is more than five points away from its target. */
function rebalance(h: Holding, mix: Mix): string[] {
  const now = mixOf(h);
  const away = (["equity", "debt", "gold"] as const).filter((a) => Math.abs(now[a] - mix[a]) > DRIFT_LIMIT);
  if (!away.length) return [];
  const sum = total(h);
  const change = (["equity", "debt", "gold"] as const).map((a) => ({ a, by: (sum * mix[a]) / 100 - h[a] }));
  change.forEach(({ a, by }) => (h[a] += by));
  const from = change.filter((c) => c.by < -sum * 0.005);
  const to = change.filter((c) => c.by > sum * 0.005);
  return [`${neat(from.reduce((x, c) => x - c.by, 0))} moves from ${list(from.map((c) => ASSET_NAME[c.a]))} to ${list(to.map((c) => ASSET_NAME[c.a]))}`];
}
const takeFrom = (h: Holding, amount: number) => { const share = clamp(1 - amount / Math.max(1, total(h)), 0, 1); (Object.keys(h) as Asset[]).forEach((a) => (h[a] *= share)); };

/** What each choice is called on its button. */
export function allChoices(id: EventId): { value: string; label: string }[] {
  const all = {
    bonus: [{ value: "plan", label: "Put it into my plan" }, { value: "safety", label: "Keep it all as safety money" }, { value: "treat", label: "Spend it on something I've wanted" }, { value: "loan", label: "Pay off part of my loan" }],
    overspend: [{ value: "safety", label: "Use my safety money" }, { value: "skip", label: "Skip investing until it's covered" }, { value: "cut", label: "Spend less next month" }, { value: "card", label: "Put it on my credit card" }],
    rally: [{ value: "rebalance", label: "Bring it back to my plan" }, { value: "leave", label: "Let it run" }, { value: "more", label: "Move more into shares" }],
    medical: [{ value: "safety", label: "Use my safety money" }, { value: "sell", label: "Sell some investments" }, { value: "loan", label: "Take a loan" }],
    crash: [{ value: "keep", label: "Stick to my plan" }, { value: "wait", label: "Stop investing for now" }, { value: "sell", label: "Sell my shares" }, { value: "buy", label: "Buy more while prices are low" }],
  };
  return all[id];
}
/** Paying off a loan is only offered to people who have one. */
export const choicesFor = (player: Player, id: EventId) => allChoices(id).filter((c) => !(id === "bonus" && c.value === "loan") || moneyOf(player).parts.emi > 0);

/** Plays the two years up to the first event without a choice. */
export function live(player: Player, life: Life = player.life) {
  // The events test the plan made before them, so reactions here do not change it halfway through.
  const a = assess({ ...player, life: {} });
  const { income } = a.money;
  const plan = a.mix;
  let target: Mix = plan;
  let paused = false;
  let latest = 0;
  const s: State = { month: 0, safety: Math.min(a.money.savings, a.safetyTarget), holding: { equity: 0, debt: 0, gold: 0 }, owed: 0 };
  topUp(s.holding, plan, Math.max(0, a.money.savings - a.safetyTarget));
  const monthly = a.pots.reduce((sum, p) => sum + p.steady, 0);
  const copy = (): State => ({ ...s, holding: { ...s.holding } });
  const frames: Frame[] = [];
  const worth: number[] = [worthOf(s)];
  let next: Frame | null = null;

  for (let month = 1; month <= MONTHS && !next; month++) {
    s.month = month;
    const share = SHARES[month] ?? 0.009;
    s.holding.equity *= 1 + share;
    s.holding.debt *= 1 + RETURN.debt / 12;
    s.holding.gold *= 1 + RETURN.gold / 12;
    // Bills left over from an event are paid before anything is saved.
    let pool = Math.max(0, a.spare);
    const pay = Math.min(s.owed, pool);
    s.owed -= pay;
    pool -= pay;
    if (s.safety < a.safetyTarget) { const add = Math.min(a.safetyTarget - s.safety, s.safety < a.spending ? pool : pool / 2); s.safety += add; pool -= add; }
    const put = paused ? 0 : Math.min(pool, Math.max(monthly, 0));
    latest = put;
    if (put > 0) (Object.keys(target) as Asset[]).forEach((k) => (s.holding[k] += (put * target[k]) / 100));

    const event = EVENTS.find((e) => e.month === month);
    // A market move means nothing to someone who holds no shares yet.
    if (event && !((event.id === "rally" || event.id === "crash") && s.holding.equity < 500)) {
      const before = copy();
      const amount = { bonus: roundTo(income, 1_000), overspend: roundTo(a.spending * 0.35, 500), medical: roundTo(a.spending * 1.4, 1_000), rally: s.holding.equity * (1 - 1 / (1 + RALLY)), crash: (s.holding.equity * CRASH) / (1 - CRASH) }[event.id];
      const frame: Frame = { id: event.id, month, amount, before, after: null, moves: [] };
      if (!life[event.id]) next = frame;
      else { frame.moves = apply(event.id, amount); frame.after = copy(); }
      frames.push(frame);
    }
    worth.push(worthOf(s));
  }
  return { frames, next, end: copy(), worth, plan, safetyTarget: a.safetyTarget, months: a.safetyMonths };

  /** Within the limit, only this month's savings move: they go to the part that has fallen behind. */
  function nudge(why: string): string[] {
    const h = s.holding;
    if (latest < 100) return [why];
    (Object.keys(target) as Asset[]).forEach((k) => (h[k] -= (latest * target[k]) / 100));
    const parts = topUp(h, target, latest);
    return [why, `This month's ${neat(latest)} goes to ${list(parts.map((p) => ASSET_NAME[p]))}, to catch up`];
  }
  function apply(id: EventId, amount: number): string[] {
    const h = s.holding;
    const fill = (money: number) => { const add = Math.min(money, Math.max(0, a.safetyTarget - s.safety)); s.safety += add; return add; };
    const spend = (money: number, otherwise: string): string[] => {
      const from = Math.min(money, s.safety);
      s.safety -= from;
      s.owed += money - from;
      return [...(from ? [`${neat(from)} comes out of your safety money`] : []), ...(money - from > 1 ? [`${neat(money - from)} more ${otherwise}`] : []), "New savings refill your safety money first, so your goals slow down for a while", "Your investments stay untouched"];
    };
    switch (id) {
      case "bonus": {
        if (life.bonus === "treat") return ["The bonus is spent, and your plan stays as it was"];
        if (life.bonus === "loan") return [`${neat(amount)} comes off your loan, which saves you its interest`, "Your portfolio stays as it was"];
        if (life.bonus === "safety") { s.safety += amount; return [`Your safety money grows by ${neat(amount)}`]; }
        const safe = fill(amount);
        const rest = amount - safe;
        const parts = rest > 1 ? topUp(h, target, rest) : [];
        return [...(safe > 1 ? [`${neat(safe)} tops up your safety money first`] : []), ...(rest > 1 ? [parts.length === 3 ? `${neat(rest)} is shared across your plan` : `${neat(rest)} goes to ${list(parts.map((p) => ASSET_NAME[p]))}, which ${parts.length > 1 || parts[0] !== "gold" ? "have" : "has"} fallen behind`] : [])];
      }
      case "overspend":
        if (life.overspend === "safety") return spend(amount, "comes out of next month's savings");
        if (life.overspend === "cut") return ["You make it up from next month's spending", "Your portfolio doesn't have to change"];
        s.owed += life.overspend === "card" ? amount * (1 + CARD_INTEREST) ** 3 : amount;
        return life.overspend === "card" ? [`Three months of card interest adds about ${neat(amount * ((1 + CARD_INTEREST) ** 3 - 1))}`, "Paying it off comes before investing"] : [`New investing stops until ${neat(amount)} is covered`, "Your safety money stays full for a real emergency"];
      case "medical": {
        if (life.medical === "safety") return spend(amount, "comes out of the next few months' savings");
        if (life.medical === "loan") { s.owed += amount * (1 + LOAN_INTEREST); return [`A year's interest adds about ${neat(amount * LOAN_INTEREST)}`, "Paying it off comes before investing"]; }
        const sold = Math.min(amount, total(h));
        takeFrom(h, sold);
        if (sold < amount) s.owed += amount - sold;
        return [`${neat(sold)} of your investments are sold`, ...(sold < amount ? [`The other ${neat(amount - sold)} comes out of your next few months' savings`] : []), "Your safety money stays as it was"];
      }
      case "rally": {
        if (life.rally === "leave") return ["Nothing moves, so shares are now a bigger part than you planned"];
        if (life.rally === "more") {
          const shift = Math.min(h.debt, total(h) * 0.2);
          h.debt -= shift; h.equity += shift;
          target = mixOf(h);
          return [`${neat(shift)} moves from deposits to shares`, "You now carry more risk than you planned"];
        }
        const moved = rebalance(h, target);
        return moved.length ? [...moved, "You sell a little of what has gone up, and you're back on plan"] : nudge("Shares are still within 5 points of your plan, so nothing needs to be sold");
      }
      case "crash": {
        if (life.crash === "sell") { const sold = h.equity; h.debt += sold; h.equity = 0; target = { equity: 0, debt: 100 - plan.gold, gold: plan.gold }; return [`${neat(sold)} of shares are sold and moved to deposits`, "The loss is now locked in, even if prices recover"]; }
        if (life.crash === "wait") { paused = true; return ["No new money is invested for the rest of the year", "What you hold stays as it is"]; }
        target = plan;
        if (life.crash === "buy") { const shift = Math.min(h.debt, total(h) * 0.15) ; h.debt -= shift; h.equity += shift; return [`${neat(shift)} moves from deposits to shares`, mixOf(h).equity > plan.equity + 1 ? "That is more in shares than you planned" : "That brings shares closer to your plan"]; }
        const moved = rebalance(h, target);
        return moved.length ? [...moved, "You buy a little of what has fallen, and you're back on plan"] : nudge("Everything is still within 5 points of your plan, so nothing needs to be sold");
      }
    }
  }
}

export const STEADY: Life = { bonus: "plan", overspend: "safety", rally: "rebalance", medical: "safety", crash: "keep" };
/** What each choice was, in words that follow "you". */
export const DID: { [K in EventId]: Record<NonNullable<Life[K]>, string> } = {
  bonus: { plan: "put your bonus into the plan", safety: "kept your bonus as safety money", treat: "spent your bonus on something you wanted", loan: "used your bonus to pay off part of a loan" },
  overspend: { safety: "covered an expensive month from safety money", skip: "skipped investing to cover an expensive month", card: "put an expensive month on a credit card", cut: "spent less the month after an expensive one" },
  rally: { rebalance: "went back to your plan after shares jumped", leave: "let shares run after they jumped", more: "moved more into shares after they jumped" },
  medical: { safety: "paid a hospital bill from safety money", sell: "sold investments to pay a hospital bill", loan: "took a loan for a hospital bill" },
  crash: { keep: "stuck to your plan when shares fell", wait: "stopped investing when shares fell", sell: "sold your shares when they fell", buy: "bought more when shares fell" },
};
export const didIn = (life: Life, id: EventId) => (life[id] ? (DID[id] as Record<string, string>)[life[id]] : null);
