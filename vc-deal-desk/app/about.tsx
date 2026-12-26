import type { AiAgent } from "../lib/prompts";
import type { DeskState } from "./use-desk";

type Member = { name: string; kind: "AI" | "Code" | "Person"; job: string; limit: string; agent?: AiAgent };
const TEAM: Member[] = [
  { name: "Chief of staff", kind: "Code", job: "Runs every step in order and hands the work on.", limit: "Never skips the research to get to a score sooner." },
  { name: "Reader", kind: "AI", agent: "reader", job: "Turns a deck into a CRM row, and picks out the claims worth checking.", limit: "Leaves a gap blank and doesn’t guess." },
  { name: "Researcher", kind: "AI", agent: "researcher", job: "Searches the web for the size of the industry, government rules, rivals and news.", limit: "Links that didn’t come from its own search are thrown away." },
  { name: "Scorer", kind: "AI", agent: "scorer", job: "Gives marks out of 5, only against startups in the same industry, country and rough stage.", limit: "Doesn’t decide which marks matter more. You do." },
  { name: "Rulebook", kind: "Code", job: "Checks each quote is really in the deck, does the sums, ranks, and learns your weights.", limit: "A score without proof is dropped and shown as unknown." },
  { name: "Call prep", kind: "AI", agent: "prep", job: "Writes the brief and the questions.", limit: "Never asks about personal life, health or age." },
  { name: "Call reviewer", kind: "AI", agent: "reviewer", job: "Compares the deck with the call transcript.", limit: "Doesn’t judge the founders as people. That box is yours." },
];

export const About = ({ instructions, desk }: { instructions: Record<AiAgent, string>; desk: DeskState }) => (
  <>
    <header className="head">
      <h1>How it works</h1>
    </header>
    <p className="lead">AI reads, searches and writes. Code checks its proof and does the sums. You decide who to meet, and nothing is sent until you send it.</p>
    <ol className="team">
      {TEAM.map((m) => (
        <li key={m.name}>
          <h2>{m.name}</h2>
          <span className={`kind ${m.kind}`}>{m.kind}</span>
          <div>
            <p>{m.job}</p>
            <p className="soft">{m.limit}</p>
            {m.agent && (
              <details>
                <summary>Read its instructions</summary>
                <pre>{instructions[m.agent]}</pre>
              </details>
            )}
          </div>
        </li>
      ))}
    </ol>
    <section className="notes">
      <div>
        <h2>Your decks</h2>
        <p>The PDF is opened in your browser and stays there. Its slides are sent to Claude to be read, and this site keeps no copy. Anthropic may hold requests for up to 30 days under its own terms. Your choices, notes and transcripts are saved in this browser too. If you remove a deck, what the AI found is kept here, so adding it again costs nothing.</p>
        <button className="btn" disabled={desk.busy} onClick={desk.clear}>
          Delete everything from this browser
        </button>
      </div>
      <div>
        <h2>What it can’t do yet</h2>
        <p>It doesn’t read your inbox or your calendar. Invites open in your own mail app for you to send, and calls are added through a calendar file. The scores are a first sort, not investment advice.</p>
      </div>
      <div>
        <h2>The samples</h2>
        <p>The six sample companies are made up, and the AI’s answers about them were saved earlier, so they open straight away. Your own decks are read live. Rivals and market figures are real, with links.</p>
      </div>
    </section>
  </>
);
