import type { RecordedRun } from "../lib/load";
import type { score } from "../lib/score";
import type { Decision } from "../lib/types";
import { DECISION } from "./labels";

type Marks = ReturnType<typeof score>;

export function Proof({ ai, words, run, onOpen }: { ai: Marks | null; words: Marks; run: RecordedRun | null; onOpen: (ref: string) => void }) {
  const marks = ai ?? words;
  const lookups = run ? Object.values(run.investigations).reduce((n, i) => n + (i.lookups?.length ?? 0), 0) : 0;
  return (
    <>
      <h1 tabIndex={-1}>
        {marks.decisions} of {marks.total} next steps were right
      </h1>
      <p className="lead">The right answers were written down before any run.</p>
      <div className="facts">
        {ai && (
          <p className="card pad">
            <b>
              {ai.decisions}/{ai.total}
            </b>
            With Claude
          </p>
        )}
        <p className="card pad">
          <b>
            {words.decisions}/{words.total}
          </b>
          With word matching
        </p>
        {lookups > 0 && (
          <p className="card pad">
            <b>{lookups}</b>
            Look-ups the Investigator chose to make
          </p>
        )}
      </div>
      <section className="card pad">
        <h2>Open any gap</h2>
        <ul className="cases">
          {marks.rows.map((r) => (
            <li key={r.case}>
              <button onClick={() => onOpen(r.gap)}>
                <span>{r.title}</span>
                <span className="soft">{DECISION[r.gotDecision as Decision]?.label ?? r.gotDecision}</span>
                <strong className={r.decisionRight ? "ok" : "miss"}>{r.decisionRight ? "Right" : "Wrong"}</strong>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className="soft note">
        {run
          ? `This page replays one saved run by ${run.model} from ${new Date(run.recordedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}. Ten made-up cases show that the design works, not how accurate it would be on real payments.`
          : "No Claude run is saved for the current files, so these answers come from word matching."}
      </p>
    </>
  );
}
