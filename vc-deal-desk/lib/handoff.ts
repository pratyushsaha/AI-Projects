/** Hands work to the tools the associate already uses: Gmail, any mail app, any calendar, and a spreadsheet or CRM. No sign-in needed. */
import { askText, nameOf, scoreOf, type Scored, type Weights } from "./rules";
import { type Deal, type Question } from "./types";

export type Mail = { to: string; subject: string; body: string };
export const gmailLink = ({ to, subject, body }: Mail) => `https://mail.google.com/mail/?${query({ view: "cm", fs: "1", to, su: subject, body })}`;
export const mailtoLink = ({ to, subject, body }: Mail) => `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?${query({ subject, body: body.replace(/\n/g, "\r\n") })}`;
const query = (fields: Record<string, string>) => Object.entries(fields).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
/** Calendar files allow 75 bytes a line. Longer ones continue on the next line after a space. */
function fold(line: string) {
  const out: string[] = [];
  let now = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 74) {
      out.push(now);
      now = " ";
      size = 1;
    }
    now += ch;
    size += n;
  }
  return [...out, now].join("\r\n");
}

/** Every question, for the first reminder. Only the ones that can't be missed, for the second. */
export function questionLists(questions: Question[], own: string) {
  const mine = own.split("\n").map((q) => q.trim()).filter(Boolean);
  const list = (items: string[]) => items.map((q, i) => `${i + 1}. ${q}`).join("\n");
  return { all: list([...questions.map((q) => q.ask), ...mine]), must: list([...questions.filter((q) => q.must).map((q) => q.ask), ...mine]) };
}

export const CALL_MINUTES = 30;
export type Invite = { id: string; company: string; at: Date; brief: string; all: string; must: string };

/** A calendar event with a reminder 30 minutes before, holding every question, and one 15 minutes before with only the essentials. */
export function calendarFile(call: Invite, now = new Date()): string {
  const alarm = (minutes: number, text: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:-PT${minutes}M`, `DESCRIPTION:${escape(text)}`, "END:VALARM"];
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Deal desk//EN",
      "BEGIN:VEVENT",
      `UID:${call.id}@deal-desk`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(call.at)}`,
      `DTEND:${stamp(new Date(call.at.getTime() + CALL_MINUTES * 60_000))}`,
      `SUMMARY:${escape(`Call with ${call.company}`)}`,
      `DESCRIPTION:${escape(details(call))}`,
      ...alarm(30, `${call.company} in 30 minutes\n${call.all}`),
      ...alarm(15, `${call.company} in 15 minutes. Don't leave without:\n${call.must}`),
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
const details = (call: Invite) => `${call.brief}\n\nDon't leave without:\n${call.must}\n\nAll questions:\n${call.all}`;
export const googleCalendarLink = (call: Invite) =>
  `https://calendar.google.com/calendar/render?${query({ action: "TEMPLATE", text: `Call with ${call.company}`, dates: `${stamp(call.at)}/${stamp(new Date(call.at.getTime() + CALL_MINUTES * 60_000))}`, details: details(call) })}`;

export const statusText = (deal: Deal, pick: boolean | undefined) => {
  if (deal.outcome) return { ahead: "Moving ahead", wait: "Waiting", pass: "Passed" }[deal.outcome];
  if (pick === false) return "Passed";
  if (deal.callAt) return `Call ${new Date(deal.callAt).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
  return pick ? "Invited" : "To review";
};

/** Opens in Excel or Google Sheets, and most CRMs can import it. */
export function csv(deals: Deal[], scored: Scored[], weights: Weights, status: (d: Deal) => string): string {
  // A leading = + - or @ would run as a formula in a spreadsheet.
  const cell = (v: string | null | undefined) => `"${(v ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
  const rows = deals.map((d) => {
    const s = scored.find((x) => x.id === d.id);
    const r = d.reading;
    return [nameOf(d), r?.what, r?.sector, r?.country, r?.stage, r?.sells_to, r && askText(r.ask), s && scoreOf(s, weights).toFixed(1), status(d), d.card?.for, d.card?.against, r?.contact_name, r?.contact_email, d.notes];
  });
  return `\uFEFF${[["Company", "What it does", "Sector", "Country", "Stage", "Sells to", "Raising", "Score out of 5", "Status", "For", "Against", "Contact", "Email", "Your notes"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
