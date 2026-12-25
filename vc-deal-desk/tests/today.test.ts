import { describe, expect, test } from "vitest";
import { DAY, dueToday, longestWaiting, standing, statusText } from "../lib/today";
import type { Deal } from "../lib/types";
import { changes, olderDeck, sameCompany, takeOver } from "../lib/versions";
import { deal, reading } from "./make";

const now = new Date("2026-12-26T12:00").getTime();
const at = (d: Partial<Deal>) => deal({ added: now, ...d });
const none = () => undefined;

describe("where a deal stands", () => {
  test("the clock moves a call from booked to done, half an hour after it starts", () => {
    expect(standing(at({ callAt: "2026-12-26T11:31" }), true, now)).toBe("booked");
    expect(standing(at({ callAt: "2026-12-26T11:30" }), true, now)).toBe("write_up");
  });
  test("an invite needs a nudge after three days without a call, and a nudge starts the wait again", () => {
    expect(standing(at({ invitedAt: now - 2 * DAY }), true, now)).toBe("invited");
    expect(standing(at({ invitedAt: now - 3 * DAY }), true, now)).toBe("follow_up");
    expect(standing(at({ invitedAt: now - 9 * DAY, callAt: "2026-12-28T10:00" }), true, now)).toBe("booked");
  });
  test("a decision ends it, whatever the clock says", () => expect(standing(at({ callAt: "2026-12-01T10:00", outcome: "wait" }), undefined, now)).toBe("wait"));
  test("shows how long a deck has waited", () => {
    expect(statusText(at({}), undefined, now)).toBe("To review");
    expect(statusText(at({ added: new Date("2026-12-25T23:50").getTime() }), undefined, now)).toBe("To review, 1 day");
  });
});

describe("the backlog", () => {
  const old = at({ id: "old", added: now - 6 * DAY });
  const older = at({ id: "older", added: now - 9 * DAY });
  test("brings up the oldest deck that isn't suggested already", () => {
    expect(longestWaiting([old, older], none, [], now)?.id).toBe("older");
    expect(longestWaiting([old, older], none, ["older"], now)?.id).toBe("old");
    expect(longestWaiting([old, older], (id) => (id === "older" ? false : undefined), [], now)?.id).toBe("old");
    expect(longestWaiting([at({ added: now - 2 * DAY })], none, [], now)).toBeNull();
  });
  test("lists today's calls first and leaves out tomorrow's", () => {
    const deals = [at({ id: "nudge", invitedAt: now - 4 * DAY }), at({ id: "done", callAt: "2026-12-25T10:00" }), at({ id: "late", callAt: "2026-12-26T17:00" }), at({ id: "soon", callAt: "2026-12-26T13:00" }), at({ id: "tomorrow", callAt: "2026-12-27T13:00" })];
    expect(dueToday(deals, () => true, now).map((d) => d.deal.id)).toEqual(["soon", "late", "done", "nudge"]);
  });
});

describe("a newer deck from the same company", () => {
  const first = at({ id: "v1", added: now - 5 * DAY, slides: ["40 paying customers", "94% efficient"], callAt: "2026-12-28T10:00", notes: "Liked it", reading: reading({ company: "Acme Technologies Pvt. Ltd.", claims: [claim("40 paying customers"), claim("94% efficient")] }) });
  const second = at({ id: "v2", slides: ["55 paying customers", "94%\nefficient"], reading: reading({ company: "ACME", ask: { amount: 15, unit: "INR crore", quote: "" }, claims: [claim("55 paying customers")] }) });
  function claim(quote: string) {
    return { id: quote, slide: 1, quote, status: "needs_proof" as const, note: "", sum: null };
  }
  test("matches the company by name, but not a namesake in another business", () => {
    expect(olderDeck(second, [first, second])?.id).toBe("v1");
    expect(sameCompany(reading({ company: "Nova", contact_email: "a@nova.example" }), reading({ company: "Nova", contact_email: "b@other.example", sector: "Fintech" }))).toBe(false);
    expect(sameCompany(reading({ company: null }), reading({ company: null }))).toBe(false);
    expect(olderDeck({ ...second, separate: true }, [first, second])).toBeUndefined();
  });
  test("carries on with the call and the wait, but reopens a deal that was passed", () => {
    expect(takeOver(second, first, true)).toMatchObject({ keepChoice: true, deal: { added: first.added, callAt: first.callAt, notes: "Liked it" } });
    expect(takeOver(second, { ...first, outcome: "pass" }, false)).toMatchObject({ keepChoice: false, deal: { added: now, callAt: "", outcome: null, notes: "Liked it" } });
  });
  test("lists what changed, and only calls a claim gone if its words are gone", () => {
    const diff = changes(takeOver(second, first, undefined).deal);
    expect(diff).toEqual({ facts: [{ what: "Raising", before: "₹12 Cr", after: "₹15 Cr" }], gone: ["40 paying customers"], added: ["55 paying customers"] });
  });
});
