import type { RecordedRun } from "../lib/load";
import type { score } from "../lib/score";
import type { Decision } from "../lib/types";
import { knownMisses } from "./case";
import { DECISION } from "./labels";

type Marks = ReturnType<typeof score>;

export function Proof({ ai, words, run, onOpen }: { ai: Marks | null; words: Marks; run: RecordedRun | null; onOpen: (ref: string) => void }) {
  const marks = ai ?? words;
  const misses = run ? knownMisses(run) : [];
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
        {misses.length > 0 && (
          <p className="card pad">
            <b>{misses.length}</b>
            Known mistakes in Claude&apos;s drafts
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
                <span className="soft">
                  {DECISION[r.gotDecision as Decision]?.label ?? r.gotDecision}
                  {misses.includes(r.gap) && ", mistake in the draft"}
                </span>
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
