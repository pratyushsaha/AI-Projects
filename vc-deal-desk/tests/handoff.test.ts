import { expect, test } from "vitest";
import { calendarFile, csv, gmailLink, mailtoLink, questionLists } from "../lib/handoff";
import { EQUAL } from "../lib/learn";
import { deal, reading } from "./make";

test("the two reminders carry the right questions", () => {
  const lists = questionLists([{ ask: "Is it live?", why: "", must: true }, { ask: "Who pays; and when, exactly?", why: "", must: false }], "My own\n\n");
  const file = calendarFile({ id: "x", company: "Acme", at: new Date("2026-12-29T10:30:00Z"), brief: "Short.", ...lists }, new Date(0));
  const lines = file.replace(/\r\n /g, "").split("\r\n");
  const alarm = (m: number) => lines[lines.indexOf(`TRIGGER:-PT${m}M`) + 1];
  expect(lines).toContain("DTSTART:20261229T103000Z");
  expect(alarm(30)).toContain("Who pays\\; and when\\, exactly?");
  expect(alarm(15)).toContain("1. Is it live?\\n2. My own");
  expect(alarm(15)).not.toContain("Who pays");
  expect(file.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
});
test("mail links keep line breaks and symbols", () => {
  const mail = { to: "a@b.example", subject: "R&D?", body: "Hi,\nline 2 & more" };
  expect(new URL(gmailLink(mail)).searchParams.get("body")).toBe(mail.body);
  expect(new URL(mailtoLink(mail)).searchParams.get("subject")).toBe("R&D?");
});
test("a deck can't slip a formula into the exported spreadsheet", () => {
  const out = csv([deal({ reading: reading({ company: '=HYPERLINK("http://bad.example")' }) })], [], EQUAL, () => "To review");
  expect(out).toContain(`"'=HYPERLINK(""http://bad.example"")"`);
});
