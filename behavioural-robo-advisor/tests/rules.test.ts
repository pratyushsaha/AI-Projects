import { describe, expect, it } from "vitest";
import { CHAT, optionsOf, TOPICS } from "../lib/chat";
import { bombAt, bombPayout, calmIn, fallResult, nervesState } from "../lib/experiments";
import { problemWith } from "../lib/figures";
import { estimateGoal, GOALS, targetsOf } from "../lib/goals";
import { CITIES, guessMoney, moneyOf, spendingOf, suggestedMonths } from "../lib/household";
import { evidenceFor, type Moment, plainInsights, WANTED, wrongAboutGoals } from "../lib/insights";
import { choicesFor, EVENTS, live, mixOf, STEADY } from "../lib/life";
import { rupees } from "../lib/money";
import { bestMix, equityCap, FRONTIER, LIMITS, mixFor, volatility } from "../lib/portfolio";
import { assess, assessRisk, didScore, oddsFor, saidScore, thisMonth } from "../lib/profile";
import { inputOf, mark, players } from "../lib/score";
import { type Figures, type FigureTopic, inWords, plainFigures, sane, withDigits } from "../lib/spoken";
import { ABOUT, type About, askedAs, factsFor, goalFrom, moreTime, plainIdeas, plainText, READ_TOPICS, sameAsLabel, type Wish, withFigures } from "../lib/steps";
import { type Answer, KINDS, newPlayer, PARTS, type Player, PlayerSchema } from "../lib/types";

const everyone = players.map((p) => ({ id: p.id, player: inputOf(p) }));
const of = (id: string) => everyone.find((p) => p.id === id)!.player;
const answers = (...options: (number | null)[]): Answer[] => options.map((option, i) => ({ topic: TOPICS[i], option }));
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

describe("the chat and the guessed month", () => {
  it("never shows what an answer means in the question or the choice", () => {
    for (const t of TOPICS) for (const o of optionsOf(t)) expect(`${CHAT[t].ask} ${o.label}`).not.toContain(o.reads);
  });
  it("keeps every guessed month within the income, in round figures", () => {
    for (let n = 0; n < 4 ** 4; n++) {
      const o = (i: number) => Math.floor(n / 4 ** i) % 4;
      for (const city of [0, 7, 8]) for (const income of [undefined, 10_000, 1_25_000, 10_00_000]) {
        const m = guessMoney(answers(city, o(0), o(1), o(2), o(3), o(0), o(1), o(2)), income);
        expect(spendingOf(m)).toBeLessThanOrEqual(m.income * 0.95);
        for (const p of PARTS) expect(m.parts[p] % 500).toBe(0);
      }
    }
  });
  it("does not let one answer decide the spending", () => {
    const base = spendingOf(guessMoney(answers(2, 0, 0, 1, 1, 1, 1, 3)));
    for (const topic of [3, 4, 5]) for (const option of [0, 3]) { const a = answers(2, 0, 0, 1, 1, 1, 1, 3); a[topic].option = option; expect(Math.abs(spendingOf(guessMoney(a)) / base - 1)).toBeLessThan(0.08); }
  });
  it("draws nothing from an answer it did not understand", () => {
    expect(guessMoney(answers(2, 0, 0, null, 1, 1, 1, 3)).parts.fun).toBe(guessMoney(answers(2, 0, 0).concat(answers(2, 0, 0, null, 1, 1, 1, 3).slice(4))).parts.fun);
  });
  it("suggests six months of safety money when income is uneven or the family relies on it", () => {
    expect(suggestedMonths(answers(2, 0, 0, 0, 0, 0, 0, 1))).toBe(3);
    expect(suggestedMonths(answers(2, 1, 0, 0, 0, 0, 0, 1))).toBe(6);
    expect(suggestedMonths(answers(2, 0, 0, 0, 0, 0, 0, 0))).toBe(6);
  });
});

describe("goal costs", () => {
  const inCity = (city: number) => ({ ...newPlayer(1), answers: answers(city, 0, 0, 1, 1, 1, 1, 3) });
  it("stays close to the published prices", () => {
    // A 1,000 sq ft flat at the city's average price, before 7% for registration.
    CITIES.slice(0, 7).forEach((c, i) => { const g = estimateGoal(inCity(i), "home", [0]); expect(g.low).toBeLessThan(c.home[0] * 1_070); expect(g.high).toBeGreaterThan(c.home[1] * 1_070); });
    const wedding = estimateGoal(inCity(2), "wedding", [2, 1]);
    expect(wedding.low).toBeGreaterThan(20_00_000);
    expect(wedding.high).toBeLessThan(45_00_000);
    expect(estimateGoal(inCity(2), "vehicle", [1])).toMatchObject({ low: 2_50_000, high: 2_80_000 });
  });
  it("gives every goal a sensible range for every answer", () => {
    for (const kind of KINDS) for (const city of [0, 7, 8]) for (let i = 0; i < GOALS[kind].asks[0].options.length; i++) { const g = estimateGoal(inCity(city), kind, [i, 0]); expect(g.low).toBeGreaterThan(0); expect(g.high).toBeGreaterThanOrEqual(g.low); }
  });
  it("saves for the player's part, at the price on the day", () => {
    const g = { ...estimateGoal(inCity(2), "home", [0]), low: 100, high: 300, share: 20, years: 2 };
    expect(targetsOf(g).today).toBe(40);
    expect(targetsOf(g).middle).toBeCloseTo(40 * 1.05 ** 2);
  });
});

describe("the games", () => {
  it("pays for boxes unless the bomb was opened", () => {
    const bomb = bombAt(3);
    expect(bombPayout(3, bomb - 1)).toBe((bomb - 1) * 100);
    expect(bombPayout(3, bomb)).toBe(0);
  });
  it("scores how someone behaved in the fall, never how it ended", () => {
    expect(calmIn(["sell"])).toBeLessThan(calmIn(["hold", "sell"]));
    expect(calmIn(["hold", "hold", "sell"])).toBeLessThan(calmIn(["hold", "hold", "hold"]));
    expect(calmIn(["add", "add", "add"])).toBeGreaterThan(calmIn(["hold", "hold", "hold"]));
    expect(fallResult(1, ["sell"]).end).toBe(92_000);
  });
  it("counts the first try, unless the player asks for the latest", () => {
    const p = of("steady-secure");
    const again: Player = { ...p, games: { boxes: [...p.games.boxes, 95], coins: p.games.coins, crash: [...p.games.crash, ["sell"]] } };
    expect(didScore(again).score).toBe(didScore(p).score);
    expect(didScore({ ...again, useLatest: true }).calm).toBeLessThan(didScore(p).calm);
  });
  it("reads investing more when looking less as less steady", () => expect(nervesState([25, 25, 25, 25], [100, 100]).steadiness).toBeLessThan(nervesState([50, 50, 50, 50], [50, 50]).steadiness));
});

describe("the portfolio", () => {
  it("only offers mixes that no other mix beats", () => {
    for (let i = 1; i < FRONTIER.length; i++) expect(FRONTIER[i].reward).toBeGreaterThan(FRONTIER[i - 1].reward);
    for (const { mix } of FRONTIER) { expect(mix.equity + mix.debt + mix.gold).toBe(100); expect(mix.gold).toBeLessThanOrEqual(LIMITS.mostGold); expect(mix.debt).toBeGreaterThanOrEqual(LIMITS.leastDebt); }
    expect(volatility(bestMix(0.1))).toBeLessThanOrEqual(0.1);
  });
  it("keeps money needed within three years out of shares, and never gives a nearer goal more", () => {
    for (const years of [1, 2, 3]) expect(mixFor(100, years).equity).toBe(0);
    for (let y = 4; y < 30; y++) { expect(mixFor(100, y).equity).toBeLessThanOrEqual(equityCap(y)); expect(mixFor(70, y).equity).toBeGreaterThanOrEqual(mixFor(70, y - 1).equity); }
  });
  it.each(everyone)("never goes above what $id can afford, whatever they pick", ({ player }) => {
    const { afford } = assessRisk(player);
    expect(assessRisk(player).final).toBeLessThanOrEqual(afford.score);
    expect(assessRisk({ ...player, dial: 100 }).final).toBe(afford.score);
    expect(assessRisk({ ...player, dial: 0 }).final).toBe(0);
  });
  it.each(everyone)("splits the month of $id into parts that add up", ({ player }) => {
    const a = assess(player);
    for (const when of ["now", "steady"] as const) expect(sum(thisMonth(a, when).map((l) => l.amount))).toBe(Math.max(0, a.spare));
  });
  it("saves only for safety until one month is covered, and shares the money after that", () => {
    expect(thisMonth(assess(of("talks-big"))).map((l) => l.id)).toEqual(["safety"]);
    const lines = thisMonth(assess(of("breadwinner")));
    expect(lines.map((l) => l.id)).toContain("safety");
    expect(lines.length).toBeGreaterThan(1);
  });
  it("puts more aside for the same goal when it is nearer, and helps the chances with more time", () => {
    const p = of("cautious-secure");
    const by = (years: number) => assess({ ...p, goals: [{ ...p.goals[0], years }] }).goalPots[0].need;
    expect(by(6)).toBeGreaterThan(by(12));
    // Safety money takes most of this month at first, so the goal needs longer than the month alone suggests.
    const more = moreTime(of("bold-broke"))!;
    expect(more.years).toBeGreaterThan(4);
    expect(parseInt(more.chance)).toBeGreaterThanOrEqual(60);
    expect(moreTime(of("talks-big"))).toBeNull();
    expect(moreTime(of("breadwinner"))).toBeNull();
  });
  it("aims at a chance of about 3 in 4 when there is enough money", () => {
    const [trip, home] = oddsFor(of("steady-secure"));
    expect(trip.chance).toBeGreaterThanOrEqual(75);
    expect(home.chance).toBeGreaterThanOrEqual(70);
    expect(home.low).toBeGreaterThanOrEqual(home.chance);
    expect(home.high).toBeLessThanOrEqual(home.chance);
  });
  it("works for someone with no goal, and with nothing left over", () => {
    const grow = assess(of("quietly-brave"));
    expect(grow.goalPots).toHaveLength(0);
    expect(grow.pots[0].steady).toBeCloseTo(35_000, -1);
    const money = moneyOf(of("breadwinner"));
    const tight = assess({ ...of("breadwinner"), money: { ...money, income: 40_000 } });
    expect(tight.spare).toBeLessThan(0);
    expect(thisMonth(tight)).toEqual([]);
  });
  it("asks when words and games disagree, and leans the way the player says", () => {
    const p = of("talks-big");
    const willing = (trust: Player["trust"]) => assessRisk({ ...p, trust }).willing;
    expect(assessRisk(p).mismatch).toBe(true);
    expect(willing("did")).toBeLessThan(willing("between"));
    expect(willing("between")).toBeLessThan(willing("said"));
    expect(saidScore(p)).toBeGreaterThan(didScore(p).score);
  });
  it("marks the made-up players better than a questionnaire", () => {
    const marks = players.map(mark);
    expect(marks.filter((m) => m.checks.equity && m.checks.first).length).toBeGreaterThan(marks.filter((m) => m.baselineChecks.equity && m.baselineChecks.first).length);
  });
});

describe("life happens", () => {
  const steady = { ...of("steady-secure"), life: {} };
  it("stops at each event until the player chooses", () => {
    let life: Player["life"] = {};
    for (const { id } of EVENTS) { const run = live(steady, life); expect(run.next?.id).toBe(id); life = { ...life, [id]: STEADY[id] }; }
    expect(live(steady, life).next).toBeNull();
    expect(live(steady, life).worth).toHaveLength(25);
  });
  it.each(everyone)("keeps the money of $id adding up for every choice", ({ player }) => {
    for (const { id } of EVENTS) for (const { value } of choicesFor(player, id)) {
      const { frames } = live(player, { ...STEADY, [id]: value });
      for (const f of frames) {
        expect(f.moves.length).toBeGreaterThan(0);
        for (const s of [f.before, f.after!]) { expect(s.safety).toBeGreaterThanOrEqual(0); expect(s.owed).toBeGreaterThanOrEqual(0); for (const n of Object.values(s.holding)) expect(n).toBeGreaterThanOrEqual(-0.01); }
        const value = (s: typeof f.before) => sum(Object.values(s.holding)) + s.safety - s.owed;
        // Moving money between parts neither makes nor loses any.
        if (f.id === "rally" || f.id === "crash") expect(value(f.after!)).toBeCloseTo(value(f.before), 0);
      }
    }
  });
  it("goes back to the plan after a big move", () => {
    const { frames, plan } = live(steady, STEADY);
    for (const id of ["rally", "crash"]) { const f = frames.find((x) => x.id === id)!; expect(Math.abs(mixOf(f.before.holding).equity - plan.equity)).toBeGreaterThan(5); expect(Math.abs(mixOf(f.after!.holding).equity - plan.equity)).toBeLessThanOrEqual(1); }
  });
  it("uses safety money for a bill and leaves investments alone", () => {
    const f = live(steady, STEADY).frames.find((x) => x.id === "medical")!;
    expect(f.before.safety - f.after!.safety).toBeCloseTo(f.amount);
    expect(f.after!.holding).toEqual(f.before.holding);
  });
  it("changes the plan only if the player reacts differently in the fall", () => {
    const base = { ...of("quietly-brave"), life: {} };
    expect(assess({ ...base, life: { bonus: "treat", overspend: "card", medical: "loan" } }).mix).toEqual(assess(base).mix);
    expect(assess({ ...base, life: { ...STEADY, crash: "sell" } }).mix.equity).toBeLessThan(assess(base).mix.equity);
  });
  it("skips market news for someone who holds no shares", () => {
    const p: Player = { ...of("bold-broke"), life: {} };
    const ids = live({ ...p, goals: [], grow: { years: 3, monthly: 2_000 } }, STEADY).frames.map((f) => f.id);
    expect(ids).toEqual(["bonus", "overspend", "medical"]);
  });
  it("only offers to pay off a loan to someone who has one", () => {
    expect(choicesFor(of("talks-big"), "bonus").map((c) => c.value)).toContain("loan");
    expect(choicesFor(steady, "bonus").map((c) => c.value)).not.toContain("loan");
  });
});

describe("words", () => {
  const moments = Object.keys(WANTED) as Moment[];
  it.each(everyone)("backs every insight for $id with real evidence, and uses no other figures", ({ player }) => {
    for (const p of [player, { ...player, life: {} }]) for (const moment of moments) {
      const evidence = evidenceFor(p, moment);
      const list = plainInsights(p, moment);
      expect(list).toHaveLength(WANTED[moment]);
      for (const x of list) {
        const used = evidence.filter((e) => x.based_on.includes(e.id));
        expect(used.map((e) => e.id).sort(), x.title).toEqual([...x.based_on].sort());
        expect(problemWith(`${x.title} ${x.text}`, used.map((e) => e.text), 400), x.text).toBeNull();
        if (moment === "goals") expect(wrongAboutGoals(p, `${x.title}. ${x.text}`)).toBeNull();
      }
    }
  });
  it.each(everyone)("answers $id with their own figures", ({ player }) => {
    expect(plainText({ step: "portfolio", player })).toContain("₹1,00,000");
    for (const about of Object.keys(ABOUT) as About[]) { const input = { step: "answer" as const, player, about }; expect(problemWith(plainText(input), factsFor(input), 600)).toBeNull(); }
  });
  it("refuses made-up figures, promises and real products", () => {
    expect(problemWith("You have ₹5,000 left.", { left: rupees(5_000) }, 100)).toBeNull();
    expect(problemWith("You have ₹6,000 left.", { left: rupees(5_000) }, 100)).toContain("6000");
    expect(problemWith("This is guaranteed.", {}, 100)).toContain("promised");
    expect(problemWith("Buy a Nifty fund.", {}, 100)).toContain("real product");
    expect(problemWith("Navi has a fund.", {}, 100)).toContain("real product");
    expect(problemWith("You live in Navi Mumbai.", {}, 100)).toBeNull();
  });
  it("refuses to say goals fit when the money falls short", () => {
    const p = of("breadwinner");
    const short = { ...p, goals: [{ ...p.goals[0], low: 50_00_000, high: 60_00_000, years: 3 }] };
    expect(wrongAboutGoals(short, "Your goal fits your month comfortably.")).not.toBeNull();
    expect(wrongAboutGoals(short, "Your goal does not fit your month yet.")).toBeNull();
    expect(wrongAboutGoals(of("cautious-secure"), "Your goal fits your month.")).toBeNull();
  });
  it("suggests two or three different goals from the prompts", () => {
    const ideas = plainIdeas(of("steady-secure"), [{ option: 2 }, { option: 0 }]);
    expect(ideas.map((i) => i.kind)).toEqual(["trip", "vehicle", "home"]);
    expect(plainIdeas(newPlayer(1), [{ option: null }, { option: null }]).length).toBeGreaterThanOrEqual(2);
  });
});

describe("what the server accepts", () => {
  const p = of("steady-secure");
  it.each([
    ["an option that does not exist", { ...p, answers: [{ topic: "work", option: 7 }] }],
    ["the same question twice", { ...p, answers: [{ topic: "work", option: 1 }, { topic: "work", option: 2 }] }],
    ["a long typed answer", { ...p, answers: [{ topic: "work", option: null, typed: "x".repeat(141) }] }],
    ["a range the wrong way round", { ...p, goals: [{ ...p.goals[0], low: 10, high: 5 }] }],
    ["a fourth goal", { ...p, goals: Array(4).fill(p.goals[0]) }],
  ])("refuses %s", (_, bad) => expect(PlayerSchema.safeParse(bad).success).toBe(false));
});

describe("answers in the player's own words", () => {
  const read = (topic: FigureTopic, typed: string) => plainFigures(topic, typed, 2026);
  it.each<[FigureTopic, string, Figures]>([
    ["share", "aadha", { share: 50 }], ["share", "Aadha main dunga", { share: 50 }], ["share", "25%", { share: 25 }], ["share", "poora", { share: 100 }], ["share", "5 lakh", { part: 5_00_000 }],
    ["cost", "20 se 25 lakh", { low: 20_00_000, high: 25_00_000 }], ["cost", "₹20-25 lakh", { low: 20_00_000, high: 25_00_000 }], ["cost", "dedh lakh", { low: 1_50_000, high: 1_50_000 }], ["cost", "sadhe teen lakh", { low: 3_50_000, high: 3_50_000 }], ["cost", "sawa do lakh", { low: 2_25_000, high: 2_25_000 }], ["cost", "sawa lakh", { low: 1_25_000, high: 1_25_000 }], ["cost", "paune do lakh", { low: 1_75_000, high: 1_75_000 }], ["cost", "around 2,50,000", { low: 2_50_000, high: 2_50_000 }],
    ["safety", "4 mahine", { months: 4 }], ["safety", "1 saal", { months: 12 }], ["safety", "aadha saal", { months: 6 }],
    ["years", "2030", { years: 4 }], ["years", "teen saal", { years: 3 }], ["years", "18 months", { years: 2 }],
    ["grow_monthly", "5k", { monthly: 5_000 }], ["grow_monthly", "aadha", { monthly_share: 50 }], ["boxes", "bas 30", { boxes: 30 }], ["stake", "3 hazaar", { stake: 3_000 }], ["stake", "sab", { stake_share: 100 }],
  ])("reads %s “%s” without the AI", (topic, typed, figures) => expect(read(topic, typed)).toEqual(figures));
  it.each<[FigureTopic, string]>([
    ["share", "25% papa denge"], ["share", "aadha main dunga, baaki papa"], ["share", "nahi dunga"], ["cost", "25"], ["cost", "aadha"], ["safety", "6 se 8 mahine"], ["years", "jab beti 18 ki hogi"], ["boxes", "200"], ["stake", "20 hazaar"], ["month", "60k salary"], ["cost", "constructor"],
  ])("leaves %s “%s” to the AI, because code could get it wrong", (topic, typed) => expect(read(topic, typed)).toBeNull());
  it.each([
    ["Sadhe chaar lakh kharcha hoga", "4.5 lakh kharcha hoga"], ["paune teen lakh lag jayega", "2.75 lakh lag jayega"], ["sawa lakh mera", "1.25 lakh mera"], ["dedh lakh tak", "1.5 lakh tak"], ["sadhe 5 hazaar", "5.5 hazaar"], ["sadhe lakh", "sadhe lakh"], ["aadha main dunga", "aadha main dunga"],
  ])("writes “%s” in digits for the AI", (typed, digits) => expect(withDigits(typed)).toBe(digits));
  it("drops figures that are out of range or belong to another question", () => {
    expect(sane("share", { share: 140, years: 3, income: 50_000 })).toEqual({ years: 3 });
    expect(sane("cost", { low: 25_00_000, high: 20_00_000 })).toEqual({ low: 20_00_000, high: 25_00_000 });
    expect(sane("boxes", { boxes: null })).toBeNull();
  });
  it("writes what it understood in plain words", () => {
    expect(inWords({ low: 20_00_000, high: 25_00_000, share: 50, years: 3 })).toBe("A cost of ₹20,00,000 to ₹25,00,000, you pay 50% of it, in 3 years");
    expect(inWords({ income: 60_000, emi: 5_000, home: 0 })).toBe("₹60,000 coming in, ₹0 for home and rent, ₹5,000 for loan EMIs");
  });
  it("turns an amount of their own into a share, and fills a goal with only what was said", () => {
    const p = of("breadwinner");
    expect(withFigures({ ...p.goals[0], low: 10_00_000, high: 10_00_000 }, { part: 4_00_000 }).share).toBe(40);
    const wish: Wish = { way: "known", kind: "vehicle", name: "My new bike", low: 1_50_000, high: 1_50_000, share: null, years: 2 };
    expect(goalFrom(p, wish)).toEqual({ costed: true, goal: { kind: "vehicle", name: "My new bike", low: 1_50_000, high: 1_50_000, share: 100, years: 2 } });
    expect(goalFrom(p, { ...wish, low: null, high: null })?.costed).toBe(false);
    expect(goalFrom(p, { ...wish, way: "grow" })).toBeNull();
  });
  it("knows every question it is asked about, and matches a typed label", () => {
    for (const topic of READ_TOPICS) expect(askedAs(topic).options.length, topic).toBeGreaterThan(1);
    expect(sameAsLabel("say", "i’d go big")).toBe(3);
    expect(sameAsLabel("say", "thoda risk chalega")).toBeNull();
    expect(sameAsLabel("crash", "sell it all!")).toBe(0);
    expect(choicesFor(of("steady-secure"), "crash").map((c) => c.label)).toEqual(askedAs("life_crash").options);
  });
});
