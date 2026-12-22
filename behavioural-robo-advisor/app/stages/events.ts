import type { Household } from "../../lib/household";
import { rupees } from "../../lib/money";
import type { Life } from "../../lib/simulate";
import type { Decisions, EventId } from "../../lib/types";

type Choice = { [K in EventId]: { event: K; id: NonNullable<Decisions[K]>; label: string; done: string } }[EventId];
export type EventCard = { title: string; text: string; choices: Choice[] };
const choice = <K extends EventId>(event: K, id: NonNullable<Decisions[K]>, label: string, done: string) => ({ event, id, label, done }) as Choice;

export function eventCard(id: EventId, household: Household, life: Life): EventCard {
  const last = life.months.at(-1)!;
  const year = Math.floor((last.month + 1) / 12);
  const salary = household.income * 1.06 ** year;
  const spending = household.expenses * 1.05 ** year;
  switch (id) {
    case "bonus":
      return { title: "Your first bonus arrives", text: `You get around ${rupees(Math.round((salary * household.bonusMonths) / 1000) * 1000)} on top of your usual pay. What do you do with it?`, choices: [
        choice(id, "invest", "Invest it with the rest", "invested the bonus"), choice(id, "save", "Keep it as savings", "kept the bonus as savings"),
        choice(id, "prepay", household.loan > 0 ? "Pay off some of the loan" : "Set it aside for a loan later", household.loan > 0 ? "put the bonus towards the loan" : "set the bonus aside"), choice(id, "spend", "Spend it, I earned it", "spent the bonus")] };
    case "tip":
      return { title: "A friend shares a hot tip", text: "“This small company is up 60% since March. It will double by Diwali. Everyone in our group is in.”", choices: [
        choice(id, "big", `Put in three months' pay, ${rupees(Math.round((salary * 3) / 1000) * 1000)}`, "put three months' pay into the tip"), choice(id, "small", `Try half a month's, ${rupees(Math.round(salary / 2 / 1000) * 1000)}`, "put half a month's pay into the tip"), choice(id, "ignore", "Say no thanks", "ignored the tip")] };
    case "crash":
      return { title: "Markets have crashed", text: `Equity has fallen ${Math.round(life.equityFall * 100)}% from its peak, most of it in three months. Your long-term money is now ${rupees(last.long)}. The news says it could fall further.`, choices: [
        choice(id, "sell", "Sell all my equity", "sold all equity in the crash"), choice(id, "pause", "Stop investing for a year", "stopped investing for a year"), choice(id, "hold", "Change nothing", "changed nothing in the crash"), choice(id, "buy", "Invest extra from my savings", "invested extra in the crash")] };
    case "medical":
      return { title: "A medical bill lands", text: `A parent needs treatment, and insurance does not cover ${rupees(Math.round((spending * 3) / 1000) * 1000)}. You have ${rupees(last.cash)} in savings.`, choices: [
        choice(id, "cash", "Use savings first", "paid the bill from savings"), choice(id, "sell", "Sell investments", "sold investments for the bill"), choice(id, "loan", "Take a personal loan at 18%", "took a personal loan for the bill")] };
    case "delay":
      return { title: "Your pay is late", text: `${{ delivery: "The app has put your payouts on hold for two months.", shop: "Your biggest customers say they will pay in two months.", salary: "Your company says this month's pay will come in two months.", office: "Your company says this month's pay will come in two months." }[household.work]} Rent and EMIs are still due. You have ${rupees(last.cash)} in savings.`, choices: [
        choice(id, "cash", "Live on savings", "lived on savings"), choice(id, "sell", "Sell some investments", "sold investments to cover the gap"), choice(id, "card", "Put it on the credit card", "used the credit card")] };
    case "boom":
      return { title: "Markets are booming", text: "Equity has climbed for a year. Your cousin has moved everything into it and says you are missing out.", choices: [
        choice(id, "all_in", "Move everything into equity", "moved everything into equity"), choice(id, "leave", "Stop rebalancing and let it run", "stopped rebalancing"), choice(id, "rebalance", "Keep to the mix", "kept to the mix")] };
  }
}
