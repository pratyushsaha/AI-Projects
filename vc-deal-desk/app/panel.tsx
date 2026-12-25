import { useEffect, useRef, useState } from "react";
import type { Choice } from "../lib/learn";
import { calendarFile, gmailLink, googleCalendarLink, mailtoLink, type Mail, questionLists } from "../lib/handoff";
import { afterCall, askText, checkedMarks, claimsNow, counted, CRITERION, mapKey, moneyFacts, nameOf, peersOf, placeOf, scoreOf, total } from "../lib/rules";
import { CRITERIA, type Criterion, type Deal, type Marks, type Outcome } from "../lib/types";
import { download, Link, Meter, SHORT, STATUS } from "./bits";
import { SAMPLE_CALL } from "./samples";
import { load } from "./store";
import type { DeskState } from "./use-desk";

type Props = { deal: Deal; desk: DeskState; pictures: string[] };
const TABS = ["Assessment", "Invite", "Call prep", "After the call"] as const;

export function Panel({ deal, desk, close }: { deal: Deal; desk: DeskState; close: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Assessment");
  const [pictures, setPictures] = useState<string[]>([]);
  useEffect(() => {
    load<string[]>(`pictures:${deal.id}`)
      .then((p) => setPictures(p ?? []))
      .catch(() => {});
  }, [deal.id]);
  const scored = desk.scored.find((s) => s.id === deal.id);
  if (!scored || !deal.reading) return null;
  const { reading } = deal;
  const peers = peersOf(scored, desk.scored);
  const shared = { deal, desk, pictures };
  return (
    <aside aria-label={scored.name}>
      <div className="top">
        <div className="title">
          <h2>{scored.name}</h2>
          <span className="score">{scoreOf(scored, desk.weights).toFixed(1)}</span>
          <button className="link" onClick={close}>
            Close
          </button>
        </div>
        <p className="soft">{reading.what}</p>
        <dl className="facts">
          <div>
            <dt>Stage</dt>
            <dd>{reading.stage ?? "Not stated"}</dd>
          </div>
          <div>
            <dt>Raising</dt>
            <dd>{askText(reading.ask)}</dd>
          </div>
          <div>
            <dt>Sells to</dt>
            <dd>{reading.sells_to ?? "Not stated"}</dd>
          </div>
          <div>
            <dt>{reading.sector ? SHORT[reading.sector] : "Peers"}</dt>
            <dd>{peers.length ? `${placeOf(scored, desk.scored, desk.weights)} of ${peers.length + 1}` : "No peers yet"}</dd>
          </div>
        </dl>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" className="body">
        {tab === "Assessment" && <Assessment {...shared} marks={scored.marks} peers={peers.map((p) => p.name)} />}
        {tab === "Invite" && <Invite {...shared} />}
        {tab === "Call prep" && <CallPrep {...shared} />}
        {tab === "After the call" && <AfterCall {...shared} />}
      </div>
    </aside>
  );
}

/** Opens the slide a statement came from, right under it. */
function Proof({ slide, quote, pictures }: { slide: number; quote: string; pictures: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
        Slide {slide}
      </button>
      {open && (
        <figure>
          {pictures[slide - 1] && <img src={pictures[slide - 1]} alt={`Slide ${slide}`} />}
          <figcaption>“{quote}”</figcaption>
        </figure>
      )}
    </>
  );
}

const Claims = ({ deal, pictures, after }: { deal: Deal; pictures: string[]; after: boolean }) => (
  <ul className="claims">
    {claimsNow(deal, after).map((c) => (
      <li key={c.id}>
        <p>
          “{c.quote}” <span className={`verdict-${c.status}`}>{STATUS[c.status]}</span>
        </p>
        <p>
          {c.note} {c.correct && <b>The slide’s own numbers multiply to {c.correct}.</b>}
        </p>
        {c.said && <blockquote>On the call: “{c.said}”</blockquote>}
        <Proof slide={c.slide} quote={c.quote} pictures={pictures} />
      </li>
    ))}
  </ul>
);

function Assessment({ deal, desk, pictures, marks, peers }: Props & { marks: Marks; peers: string[] }) {
  const reading = deal.reading!;
  const map = desk.maps[mapKey(reading)];
  const facts = reading.money && moneyFacts(reading.money);
  return (
    <>
      <div className="sides">
        <p>
          <b>For</b>
          <span>{deal.card!.for}</span>
        </p>
        <p>
          <b>Against</b>
          <span>{deal.card!.against}</span>
        </p>
      </div>
      {reading.note_to_ai && (
        <p className="flag">
          <b>This deck tries to instruct an AI:</b> “{reading.note_to_ai}” The scores ignore it.
        </p>
      )}
      <ul className="marks">
        {counted(reading.stage).map((c) => {
          const m = marks[c];
          return (
            <li key={c}>
              <h3>{CRITERION[c].name}</h3>
              <Meter score={m?.score ?? null} />
              <p>{m?.why}</p>
              {c === "money" && facts && (
                <p>
                  {[facts.growth && `Revenue growth ${facts.growth}`, facts.margin && `EBITDA margin ${facts.margin}`, facts.monthsOfCash !== null && `about ${facts.monthsOfCash} months of cash`].filter(Boolean).join(", ")}
                </p>
              )}
              {c === "pay" && deal.comparable && (
                <p>
                  {deal.comparable.name}: {deal.comparable.what} <Link source={deal.comparable.source} />
                </p>
              )}
              {c === "policy" && map && (
                <p>
                  {map.policy} <Link source={map.policy_source} />
                </p>
              )}
              {m?.slide && m.quote ? <Proof slide={m.slide} quote={m.quote} pictures={pictures} /> : m?.quote && <blockquote>“{m.quote}”</blockquote>}
            </li>
          );
        })}
      </ul>
      <p className="soft fine">
        {peers.length ? `Scored against ${peers.join(" and ")}.` : "There is nothing in the same industry and stage to compare it with yet, so treat the score with care."} {!counted(reading.stage).includes("money") && "Financials count from Series A."}
      </p>
      <h3>Claims to check</h3>
      <Claims deal={deal} pictures={pictures} after={false} />
      <button className="link" onClick={() => desk.remove(deal.id)}>
        Remove this deal
      </button>
    </>
  );
}

/** A message the associate can edit, then open in their own mail app. */
function Letter({ start, onOpen, children }: { start: Mail; onOpen?: () => void; children?: React.ReactNode }) {
  const [mail, setMail] = useState(start);
  const [copied, setCopied] = useState(false);
  const field = (name: keyof Mail) => ({ value: mail[name], onChange: (e: { target: { value: string } }) => setMail({ ...mail, [name]: e.target.value }) });
  return (
    <div className="letter">
      <label>
        To
        <input type="email" placeholder="The deck has no email address" {...field("to")} />
      </label>
      <label>
        Subject
        <input {...field("subject")} />
      </label>
      <label>
        Message
        <textarea rows={11} {...field("body")} />
      </label>
      {children}
      <div className="acts">
        <a className="btn main" href={gmailLink(mail)} target="_blank" rel="noreferrer" onClick={onOpen}>
          Open in Gmail
        </a>
        <a className="btn" href={mailtoLink(mail)} onClick={onOpen}>
          Open in mail app
        </a>
        <button
          className="btn"
          onClick={() =>
            navigator.clipboard.writeText(mail.body).then(
              () => setCopied(true),
              () => {},
            )
          }
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="soft fine">It opens filled in. You press send.</p>
    </div>
  );
}

const hello = (d: Deal) => `Hi${d.reading?.contact_name ? ` ${d.reading.contact_name.split(" ")[0]}` : ""},`;

function Invite({ deal, desk }: Props) {
  const choice = desk.choices.find((c) => c.deal === deal.id);
  const [reason, setReason] = useState<Criterion | null>(choice?.reason ?? null);
  const decide = (pick: boolean) => desk.choose({ deal: deal.id, pick, reason } satisfies Choice);
  const company = nameOf(deal);
  const start: Mail = {
    to: deal.reading?.contact_email ?? "",
    subject: `${company}: a first call?`,
    body: `${hello(deal)}\n\nThank you for sharing the ${company} deck. I’d like to understand it better, and one question to start with: ${deal.card!.question}\n\nCould we speak for 30 minutes this week? ${desk.booking ? `Please pick a time that suits you: ${desk.booking}` : "Please send me two or three times that suit you."}\n\nBest,\n${desk.you || "[Your name]"}`,
  };
  return (
    <>
      <fieldset>
        <legend>What decides it for you? This is optional, and it helps the tool learn.</legend>
        <div className="chips">
          {CRITERIA.filter((c) => counted(deal.reading!.stage).includes(c)).map((c) => (
            <button
              key={c}
              aria-pressed={reason === c}
              onClick={() => {
                const next = reason === c ? null : c;
                setReason(next);
                if (choice) desk.choose({ ...choice, reason: next });
              }}
            >
              {CRITERION[c].name}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="two">
        <label>
          Your name
          <input value={desk.you} onChange={(e) => desk.set({ you: e.target.value })} />
        </label>
        <label>
          Your booking link
          <input value={desk.booking} placeholder="calendly.com/you/30min" onChange={(e) => desk.set({ booking: e.target.value })} />
        </label>
      </div>
      <Letter key={`${desk.you}|${desk.booking}`} start={start} onOpen={() => decide(true)} />
      <div className="verdict">
        <p role="status">{choice ? (choice.pick ? "Marked as invited." : "Passed. It stays in your list.") : "Not interested?"}</p>
        {choice ? (
          <button className="link" onClick={() => desk.undo(deal.id)}>
            Undo
          </button>
        ) : (
          <button className="btn" onClick={() => decide(false)}>
            Pass
          </button>
        )}
      </div>
    </>
  );
}

/** Runs one AI step from a button, and says what went wrong if it fails. */
function useRun(step: () => Promise<void>) {
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const run = async () => {
    setState({ busy: true, error: null });
    const error = await step().then(
      () => null,
      (e: unknown) => (e instanceof Error ? e.message : "Something went wrong."),
    );
    if (alive.current) setState({ busy: false, error });
  };
  return { ...state, run };
}

function CallPrep({ deal, desk }: Props) {
  const { busy, error, run } = useRun(() => desk.prepare(deal.id));
  const { prep } = deal;
  const at = deal.callAt ? new Date(deal.callAt) : null;
  const call = prep && at && !Number.isNaN(at.getTime()) ? { id: deal.id, company: nameOf(deal), at, brief: prep.brief, ...questionLists(prep.questions, deal.ownQuestions) } : null;
  return (
    <>
      <label>
        When is the call?
        <input type="datetime-local" value={deal.callAt} onChange={(e) => desk.edit(deal.id, { callAt: e.target.value })} />
      </label>
      {!prep && (
        <div className="ask">
          <p>Get a short brief and the questions this deck leaves open.</p>
          <button className="btn main" disabled={busy} onClick={run}>
            {busy ? "Writing your questions" : "Prepare the call"}
          </button>
          {error && <p className="failed">{error}</p>}
        </div>
      )}
      {prep && (
        <>
          <p className="brief">{prep.brief}</p>
          <h3>Questions to ask</h3>
          {prep.questions.map((q, i) => (
            <label className="q" key={q.ask}>
              <input type="checkbox" checked={deal.ticked.includes(i)} onChange={(e) => desk.edit(deal.id, { ticked: e.target.checked ? [...deal.ticked, i] : deal.ticked.filter((n) => n !== i) })} />
              <span>
                <b>{q.ask}</b>
                {q.must && <em>Must ask</em>}
                <small>{q.why}</small>
              </span>
            </label>
          ))}
          <label>
            Your own questions, one on each line
            <textarea rows={2} value={deal.ownQuestions} onChange={(e) => desk.edit(deal.id, { ownQuestions: e.target.value })} />
          </label>
          <div className="acts">
            <button className="btn main" disabled={!call} onClick={() => call && download(`${call.company} call.ics`, "text/calendar", calendarFile(call))}>
              Add to calendar
            </button>
            {call && (
              <a className="btn" href={googleCalendarLink(call)} target="_blank" rel="noreferrer">
                Open in Google Calendar
              </a>
            )}
          </div>
          <p className="soft fine">{call ? "The calendar file reminds you 30 minutes before with every question, and 15 minutes before with only the must-asks. Google Calendar uses your own reminder settings." : "Set the time first, and the questions go into the calendar event."}</p>
        </>
      )}
    </>
  );
}

const CHOICES: [Outcome, string][] = [
  ["ahead", "Move ahead"],
  ["wait", "Wait"],
  ["pass", "Pass"],
];

function AfterCall({ deal, desk, pictures }: Props) {
  const { busy, error, run } = useRun(() => desk.review(deal.id));
  const [draft, setDraft] = useState(deal.transcript);
  const file = useRef<HTMLInputElement>(null);
  const { review } = deal;
  const before = checkedMarks(deal, desk.maps);
  const after = afterCall(deal, before);
  const stage = deal.reading!.stage;
  const keep = (t: string) => {
    setDraft(t);
    desk.edit(deal.id, { transcript: t });
  };
  if (!review)
    return (
      <div className="ask">
        <label>
          Call transcript
          <textarea rows={12} value={draft} onChange={(e) => keep(e.target.value)} placeholder="Paste the transcript from Meet, Zoom, Teams or your notetaker" />
        </label>
        <div className="acts">
          <button className="btn main" disabled={busy || !draft.trim() || draft.length > 80_000} onClick={run}>
            {busy ? "Checking the deck against the call" : "Check it against the deck"}
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            Upload a text file
          </button>
        </div>
        {deal.id === SAMPLE_CALL.deal && (
          <button className="link" onClick={() => fetch(SAMPLE_CALL.file).then((r) => r.text()).then(keep, () => {})}>
            Use the sample call
          </button>
        )}
        {draft.length > 80_000 && <p className="failed">That’s too long. Keep it under about two hours of talk.</p>}
        {error && <p className="failed">{error}</p>}
        <p className="soft fine">Only add a call that everyone agreed to record. It takes a minute or two, because it also searches for rivals and news.</p>
        <input ref={file} type="file" hidden accept=".txt,.vtt,.srt,.md,text/plain" onChange={(e) => e.target.files?.[0]?.text().then(keep)} />
      </div>
    );

  const changed = counted(stage).filter((c) => after[c] !== before[c]);
  const decide = (outcome: Outcome) => {
    desk.edit(deal.id, { outcome });
    // Waiting says nothing about taste, so only the other two teach.
    if (outcome === "wait") desk.undo(deal.id);
    else desk.choose({ deal: deal.id, pick: outcome === "ahead", reason: null });
  };
  return (
    <>
      <h3>The deck against the call</h3>
      <Claims deal={deal} pictures={pictures} after />
      <button className="link" onClick={() => desk.edit(deal.id, { review: null })}>
        Use a different transcript
      </button>
      <h3>Rivals and news</h3>
      <ul className="rivals">
        {review.rivals.map((r) => (
          <li key={r.name}>
            <b>{r.name}.</b> {r.what} <Link source={r.source} />
          </li>
        ))}
      </ul>
      <p className="so">{review.so_what}</p>

      <h3>
        Score: {total(before, stage, desk.weights).toFixed(1)} before the call, {total(after, stage, desk.weights).toFixed(1)} now
      </h3>
      <ul className="marks">
        {changed.map((c) => (
          <li key={c}>
            <h3>{CRITERION[c].name}</h3>
            <span className="shift">
              <Meter score={before[c]?.score ?? null} /> to <Meter score={after[c]?.score ?? null} />
            </span>
            <p>{after[c]?.why}</p>
          </li>
        ))}
      </ul>

      <h3>Your decision</h3>
      <fieldset>
        <legend>Your score for the founders. It replaces the AI’s.</legend>
        <div className="chips">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} aria-pressed={deal.ownTeamScore === n} aria-label={`${n} out of 5`} onClick={() => desk.edit(deal.id, { ownTeamScore: deal.ownTeamScore === n ? null : n })}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Your read of them. The AI never fills this in.
        <textarea rows={3} value={deal.notes} onChange={(e) => desk.edit(deal.id, { notes: e.target.value })} />
      </label>
      <div className="outcomes" role="group" aria-label="Your decision">
        {CHOICES.map(([o, name]) => (
          <button key={o} className="btn" aria-pressed={deal.outcome === o} onClick={() => decide(o)}>
            {name}
          </button>
        ))}
      </div>
      {deal.outcome && <Letter key={deal.outcome} start={{ to: deal.reading?.contact_email ?? "", subject: `${nameOf(deal)}: thank you for today`, body: review.emails[deal.outcome].replace("[Your name]", desk.you || "[Your name]") }} />}
    </>
  );
}
