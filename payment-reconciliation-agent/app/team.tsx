/** The cast: who is AI, who is code and who is a person. Every screen uses these names and faces. */
import { Calculator, Crown, ListChecks, type LucideIcon, PenLine, Search, ShieldCheck, Workflow } from "lucide-react";

export type Kind = "ai" | "code" | "person";
export type Member = { name: string; kind: Kind; icon: LucideIcon; job: string; uses?: string; cannot?: string };
export type WorkerId = "calculator" | "investigator" | "rulebook" | "writer" | "checker";

export const KIND: Record<Kind, string> = { ai: "AI agent", code: "Code", person: "Person" };
export const YOU: Member = { name: "You, the finance head", kind: "person", icon: Crown, job: "Make the final call on every AI suggestion" };
export const MANAGER: Member = { name: "Manager, the orchestrator", kind: "code", icon: Workflow, job: "Calls each worker in a fixed order and passes on the work" };
export const WORKERS: Record<WorkerId, Member> = {
  calculator: { name: "Calculator", kind: "code", icon: Calculator, job: "Matches the files and finds each gap", uses: "Orders, gateway report, bank statement", cannot: "Read emails" },
  investigator: { name: "Investigator", kind: "ai", icon: Search, job: "Finds the likely cause and quotes its proof", uses: "Emails, tickets, rate card", cannot: "Do maths or decide" },
  rulebook: { name: "Rulebook", kind: "code", icon: ShieldCheck, job: "Tests the proof and overrules the AI", uses: "Eight fixed rules", cannot: "Be persuaded" },
  writer: { name: "Writer", kind: "ai", icon: PenLine, job: "Drafts the message or the briefing", uses: "The finding and the figures", cannot: "Send anything" },
  checker: { name: "Checker", kind: "ai", icon: ListChecks, job: "Looks for mistakes in the draft", uses: "The draft and the documents", cannot: "Rewrite it" },
};
export const WORKER_IDS = Object.keys(WORKERS) as WorkerId[];

/** Round with an antenna is AI, square is code, and hair means a person. */
export function Face({ kind, icon: Icon }: { kind: Kind; icon: LucideIcon }) {
  return (
    <span className={`face ${kind}`} aria-hidden>
      <svg viewBox="0 0 64 64">
        {kind === "code" ? <rect className="head" x="9" y="12" width="46" height="46" rx="7" /> : <circle className="head" cx="32" cy="35" r="24" />}
        {kind === "ai" && (
          <>
            <path className="line" d="M32 5v7" />
            <circle className="solid" cx="32" cy="5" r="4" />
          </>
        )}
        {kind === "person" && <path className="solid" d="M8 33C9 14 24 8 34 9c13 1 21 11 22 24C44 32 36 28 31 21 27 28 18 32 8 33z" />}
        <circle className="solid" cx="24" cy="38" r="3.4" />
        <circle className="solid" cx="40" cy="38" r="3.4" />
        <path className="line" d={kind === "code" ? "M25 48h14" : "M25 46q7 6 14 0"} />
      </svg>
      <span className="badge">
        <Icon />
      </span>
    </span>
  );
}

const Boss = ({ member }: { member: Member }) => (
  <div className="card boss">
    <Face {...member} />
    <div>
      <p>
        <strong>{member.name}</strong> <span className={`kind ${member.kind}`}>{KIND[member.kind]}</span>
      </p>
      <p className="soft">{member.job}</p>
    </div>
  </div>
);

export function Team({ searches }: { /** Whether the Investigator in the saved run picked its own documents. */ searches: boolean }) {
  return (
    <>
      <h1 tabIndex={-1}>Meet the team that finds missing money</h1>
      <p className="lead">You are in charge. The Manager runs the work, and three of the workers are AI.</p>
      <div className="org">
        <Boss member={YOU} />
        <i className="stem" />
        <Boss member={MANAGER} />
        <Branches />
        <ul className="workers">
          {WORKER_IDS.map((id) => {
            const w = WORKERS[id];
            return (
              <li className="card worker" key={id}>
                <div className="who">
                  <Face {...w} />
                  <div>
                    <strong>{w.name}</strong>
                    <span className={`kind ${w.kind}`}>{KIND[w.kind]}</span>
                  </div>
                </div>
                <p className="job">{w.job}</p>
                <dl>
                  <dt>Uses</dt>
                  <dd>{id === "investigator" && searches ? "Its own searches of emails, tickets and records" : w.uses}</dd>
                  <dt>Can&apos;t</dt>
                  <dd>{w.cannot}</dd>
                </dl>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

/** Lines from the Manager to five equal columns. `active` lights one of them. */
export function Branches({ active }: { active?: number }) {
  const x = (i: number) => 10 + i * 20;
  return (
    <svg className="branches" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
      <path d={`M50 0V20M10 40V20H90V40${[1, 2, 3].map((i) => `M${x(i)} 20V40`).join("")}`} />
      {active !== undefined && <path className="lit" d={`M50 0V20H${x(active)}V40`} />}
    </svg>
  );
}
