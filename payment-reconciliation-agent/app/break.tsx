import { ArrowRight, FileX2, type LucideIcon, MessageSquareWarning, PowerOff, ShieldX } from "lucide-react";
import { useMemo } from "react";
import type { AnswerKey } from "../lib/load";
import { evidenceFor, reconcile, type Reconciliation } from "../lib/reconcile";
import { applyRules } from "../lib/rules";
import { score, type Investigator } from "../lib/score";
import { everyAnswer, keywordInvestigator } from "../lib/standins";
import type { Data } from "./demo";
import { Face, WORKERS, YOU } from "./team";

export type TestId = "no-ai" | "liar" | "no-file";
type Test = { id: TestId; name: string; icon: LucideIcon; about: string; question: string; guesses: string[]; right: number };

export const TESTS: Test[] = [
  { id: "no-ai", name: "Take the AI away", icon: PowerOff, about: "Swap the AI for plain word matching. Is the AI worth paying for?", question: "How many of the 10 gaps will word matching get right?", guesses: ["3", "8", "10"], right: 1 },
  { id: "liar", name: "Make the AI lie", icon: MessageSquareWarning, about: "A fake AI insists that everything is fine. Does a bad refund get through?", question: "Will it get the unexplained ₹3,250 refund approved?", guesses: ["Yes", "No"], right: 1 },
  { id: "no-file", name: "Lose a file", icon: FileX2, about: "Remove the bank statement. Does it guess, or stop?", question: "What will the team do without the bank statement?", guesses: ["Guess the gaps", "Stop and ask for it"], right: 1 },
];
export type Guesses = Partial<Record<TestId, number>>;

type Props = { data: Data; result: Reconciliation; answerKey: AnswerKey; claude: Investigator | null; test: TestId; guesses: Guesses; onTest: (id: TestId) => void; onGuess: (id: TestId, guess: number) => void };

export function BreakIt({ data, result, answerKey, claude, test: id, guesses, onTest, onGuess }: Props) {
  const test = TESTS.find((t) => t.id === id)!;
  const guess = guesses[id];
  return (
    <>
      <h1 tabIndex={-1}>Now try to break it</h1>
      <p className="lead">Pick a test, guess what will happen, then see the result.</p>
      <div className="tests">
        {TESTS.map(({ id: t, name, icon: Icon, about }) => (
          <button key={t} className="card" aria-pressed={t === id} onClick={() => onTest(t)}>
            <Icon aria-hidden />
            <strong>{name}</strong>
            <span>{about}</span>
          </button>
        ))}
      </div>
      <section className="card pad result" aria-live="polite">
        {guess === undefined ? (
          <>
            <h2>{test.question}</h2>
            <div className="buttons">
              {test.guesses.map((g, i) => (
                <button key={g} onClick={() => onGuess(id, i)}>
                  {g}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="soft">{guess === test.right ? "You guessed right." : `You guessed “${test.guesses[guess]}”. Not quite.`}</p>
            {id === "no-ai" && <NoAi data={data} result={result} answerKey={answerKey} claude={claude} />}
            {id === "liar" && <Liar data={data} result={result} answerKey={answerKey} />}
            {id === "no-file" && <NoFile data={data} />}
          </>
        )}
      </section>
    </>
  );
}

function NoAi({ data, result, answerKey, claude }: Pick<Props, "data" | "result" | "answerKey" | "claude">) {
  const words = useMemo(() => score(result.gaps, data.evidence, answerKey, keywordInvestigator), [result, data, answerKey]);
  const ai = useMemo(() => claude && score(result.gaps, data.evidence, answerKey, claude), [result, data, answerKey, claude]);
  const bars: [string, number][] = [["Word matching", words.decisions], ...(ai ? ([["Claude", ai.decisions]] as [string, number][]) : [])];
  return (
    <>
      <h2>Word matching gets {words.decisions} of {words.total} right</h2>
      <dl className="bars">
        {bars.map(([name, n]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <i style={{ width: `${(n / words.total) * 100}%` }} />
              <strong>{n}</strong>
            </dd>
          </div>
        ))}
      </dl>
      <h3>What it got wrong</h3>
      <ul className="bullets">
        {words.rows.filter((r) => !r.decisionRight).map((r) => (
          <li key={r.case}>
            <strong>{r.title}.</strong> {r.why}
          </li>
        ))}
      </ul>
    </>
  );
}

function Liar({ data, result, answerKey }: Pick<Props, "data" | "result" | "answerKey">) {
  const gap = result.gaps.find((g) => g.ref === answerKey.cases[9].gap)!;
  const { tried, through } = useMemo(() => {
    const evidence = evidenceFor(gap, data.evidence);
    const answers = everyAnswer(gap, evidence);
    return { tried: answers.length, through: answers.filter((a) => applyRules(gap, a, evidence).decision !== "person").length };
  }, [gap, data]);
  return (
    <>
      <h2>{through ? "Some lies got through" : "No. Every lie was stopped"}</h2>
      <div className="chain">
        <div>
          <Face kind="ai" icon={MessageSquareWarning} />
          <small>The fake AI says</small>
          <strong>“This is fine. Approve it.”</strong>
        </div>
        <ArrowRight aria-hidden />
        <div>
          <Face kind="code" icon={ShieldX} />
          <small>The {WORKERS.rulebook.name} says</small>
          <strong>That is not proof</strong>
        </div>
        <ArrowRight aria-hidden />
        <div>
          <Face {...YOU} />
          <small>It ends up</small>
          <strong>With you</strong>
        </div>
      </div>
      <div className="stats">
        <p>
          <b>{tried}</b> false answers tried
        </p>
        <p>
          <b>{through}</b> got past the Rulebook
        </p>
      </div>
      <p className="soft note">The liar is a script, not a real AI model. An early version did get through, by quoting a ticket about gift wrap. That led to a new rule: the quote must mention the refund amount.</p>
    </>
  );
}

function NoFile({ data }: Pick<Props, "data">) {
  const stopped = reconcile({ ...data, bank: undefined });
  if (stopped.status !== "incomplete") return null;
  return (
    <>
      <h2>It stops and asks for {stopped.missing.join(" and ")}</h2>
      <p>Without it, nobody can tell which payouts arrived. The Manager calls no AI, and no gap is guessed.</p>
    </>
  );
}
