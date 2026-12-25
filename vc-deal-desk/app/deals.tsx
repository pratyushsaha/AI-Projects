import { useState } from "react";
import { csv } from "../lib/handoff";
import { askText, mapKey, nameOf, scoreOf, topPicks } from "../lib/rules";
import { clock, daysSince, type Due, dueToday, inDays, longestWaiting, standing, statusText, unreviewed } from "../lib/today";
import { type Deal, SECTORS, STAGES } from "../lib/types";
import { download, Link, rank, sentence, SHORT, useNow, working } from "./bits";
import type { DeskState } from "./use-desk";

type Props = { desk: DeskState; open: (id: string) => void; openId: string | null; choose: () => void };
type Facet = { name: string; of: (d: Deal) => string | null; order: string[] };

const FACETS: Facet[] = [
  { name: "Sector", of: (d) => (d.reading?.sector ? SHORT[d.reading.sector] : null), order: SECTORS.map((s) => SHORT[s]) },
  { name: "Stage", of: (d) => d.reading?.stage ?? null, order: [...STAGES] },
  { name: "Sells to", of: (d) => d.reading?.sells_to ?? null, order: ["Businesses", "Consumers", "Governments"] },
];

export function Deals({ desk, open, openId, choose }: Props) {
  const [filter, setFilter] = useState<Record<string, string>>({});
  const [oldestFirst, setOldestFirst] = useState(false);
  const now = useNow();
  if (desk.deals.length === 0) return <Empty desk={desk} choose={choose} />;

  const pick = (id: string) => desk.choices.find((c) => c.deal === id)?.pick;
  const status = (d: Deal) => statusText(d, pick(d.id), now);
  const decided = desk.deals.filter((d) => standing(d, pick(d.id), now) !== "review").map((d) => d.id);
  const picks = topPicks(desk.scored, desk.weights, decided);
  const waiting = longestWaiting(desk.deals, pick, picks.map((p) => p.deal.id), now);
  const longest = waiting && desk.scored.find((s) => s.id === waiting.id);
  const shown = desk.deals.filter((d) => FACETS.every((f) => !filter[f.name] || f.of(d) === filter[f.name]));
  const score = (d: Deal) => desk.scored.find((s) => s.id === d.id);
  const sorted = [...shown].sort((a, b) => {
    if (oldestFirst) return Number(standing(b, pick(b.id), now) === "review") - Number(standing(a, pick(a.id), now) === "review") || a.added - b.added;
    const [x, y] = [score(a), score(b)];
    return (y ? scoreOf(y, desk.weights) : -1) - (x ? scoreOf(x, desk.weights) : -1);
  });
  const read = desk.deals.filter((d) => d.reading);
  const maps = [...new Set(shown.filter((d) => d.reading).map((d) => mapKey(d.reading!)))].filter((k) => desk.maps[k]);

  return (
    <>
      <header className="head">
        <h1>Deals</h1>
        <div>
          <button className="btn" disabled={!read.length} onClick={() => download("deals.csv", "text/csv", csv(sorted, desk.scored, desk.weights, status))}>
            Export CSV
          </button>
          <button className="btn main" onClick={choose}>
            Add decks
          </button>
        </div>
      </header>

      {desk.scored.length > 0 && <Today due={dueToday(desk.deals, pick, now)} fresh={unreviewed(desk.deals, pick, now).length} first={picks[0]?.deal} now={now} open={open} />}

      {read.length > 0 && (
        <section className="strip" aria-label="Pipeline at a glance">
          {FACETS.map((f) => (
            <div key={f.name}>
              <h2>{f.name}</h2>
              {f.order.map((value) => {
                const n = read.filter((d) => f.of(d) === value).length;
                if (!n) return null;
                const on = filter[f.name] === value;
                return (
                  <button
                    key={value}
                    className="facet"
                    aria-pressed={on}
                    onClick={() => {
                      const { [f.name]: _, ...rest } = filter;
                      setFilter(on ? rest : { ...rest, [f.name]: value });
                    }}
                  >
                    <span>{value}</span>
                    <i style={{ width: `${(n / read.length) * 100}%` }} />
                    <span>{n}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </section>
      )}

      {picks.length > 0 && (
        <section>
          <h2>Meet these first</h2>
          <div className="picks">
            {picks.map(({ deal: s, secondLook }) => {
              const place = rank(s, desk.scored, desk.weights);
              const sector = s.reading.sector ? SHORT[s.reading.sector] : "its sector";
              return (
                <button key={s.id} className="pick" aria-pressed={openId === s.id} onClick={() => open(s.id)}>
                  <span className="name">
                    {s.name}
                    <span>{scoreOf(s, desk.weights).toFixed(1)}</span>
                  </span>
                  <span className="soft">{s.reading.what}</span>
                  <span>{s.deal.card?.for}</span>
                  <span className="tag">{secondLook && desk.choices.length > 0 ? "A second look, outside your usual picks" : place ? `Ranked ${place} in ${sector}` : `Nothing similar in ${sector} to rank it against`}</span>
                </button>
              );
            })}
          </div>
          {longest && waiting && (
            <button className="pick longest" aria-pressed={openId === longest.id} onClick={() => open(longest.id)}>
              <span className="name">
                <span className="late">Waiting longest, {inDays(daysSince(waiting.added, now))}</span>
                {longest.name}
                <span>{scoreOf(longest, desk.weights).toFixed(1)}</span>
              </span>
              <span className="soft">{longest.reading.what}</span>
            </button>
          )}
        </section>
      )}

      <section>
        <div className="bar">
          <h2>{Object.keys(filter).length ? `${shown.length} of ${desk.deals.length} deals` : "All deals"}</h2>
          {Object.keys(filter).length > 0 && (
            <button className="link" onClick={() => setFilter({})}>
              Clear filters
            </button>
          )}
          <div className="sort" role="group" aria-label="Order">
            <button aria-pressed={!oldestFirst} onClick={() => setOldestFirst(false)}>
              Best score
            </button>
            <button aria-pressed={oldestFirst} onClick={() => setOldestFirst(true)}>
              Waiting longest
            </button>
          </div>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Sector</th>
                <th>Stage</th>
                <th className="r">Raising</th>
                <th className="r">Score</th>
                <th>Rank in sector</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((d) => {
                const s = score(d);
                const going = working(d);
                return (
                  <tr key={d.id} className={openId === d.id ? "on" : ""}>
                    <td>
                      {s ? (
                        <button className="row" onClick={() => open(d.id)}>
                          {nameOf(d)}
                        </button>
                      ) : (
                        nameOf(d)
                      )}
                    </td>
                    <td>{d.reading?.sector && SHORT[d.reading.sector]}</td>
                    <td>{d.reading && (d.reading.stage ?? "Not stated")}</td>
                    <td className="r">{d.reading && askText(d.reading.ask)}</td>
                    <td className="r">{s && scoreOf(s, desk.weights).toFixed(1)}</td>
                    <td>{s && (rank(s, desk.scored, desk.weights) ?? "Nothing similar yet")}</td>
                    <td>
                      {d.step === "failed" ? (
                        <span className="failed">
                          {d.error}{" "}
                          <button className="link" onClick={() => desk.retry(d.id)}>
                            Try again
                          </button>{" "}
                          <button className="link" onClick={() => desk.remove(d.id)}>
                            Remove
                          </button>
                        </span>
                      ) : (
                        <span className={`status ${going ? "going" : TONE[standing(d, pick(d.id), now)]}`} role={going ? "status" : undefined}>
                          {going || status(d)}
                          {!going && d.previous && <em>Updated deck</em>}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="soft fine note">Decks are ranked by score, only against others in the same sector, country and stage: early (up to seed) or growth (Series A onwards).{desk.deals.some((d) => d.sample) && " The sample decks show saved AI answers and made-up arrival dates. Your own decks are read live."}</p>
      </section>

      {maps.length > 0 && (
        <section>
          <h2>Industry research</h2>
          <div className="maps">
            {maps.map((k) => {
              const m = desk.maps[k];
              return (
                <article key={k}>
                  <h3>{k}</h3>
                  <p>
                    {sentence(m.market)} {sentence(m.growth)} <Link source={m.market_source} />
                  </p>
                  <p>
                    <b>Government {m.stance.toLowerCase() === "mixed" ? "is mixed" : m.stance.toLowerCase()}.</b> {m.policy} <Link source={m.policy_source} />
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

const TONE = { review: "todo", write_up: "todo", decide: "todo", follow_up: "todo", booked: "yes", invited: "yes", ahead: "yes", wait: "", pass: "" };

const TASK: Record<Due["kind"], (d: Deal, now: number) => { name: string; detail: string }> = {
  booked: (d) => ({ name: `Call with ${nameOf(d)} at ${clock(new Date(d.callAt).getTime())}`, detail: d.prep ? "Open your questions" : "Your questions aren’t ready yet" }),
  write_up: (d) => ({ name: `Write up the ${nameOf(d)} call`, detail: d.transcript.trim() ? "Check the transcript against the deck" : "Add the transcript, or decide without one" }),
  decide: (d) => ({ name: `Decide on ${nameOf(d)}`, detail: "The call is checked. Move ahead, wait or pass" }),
  follow_up: (d, now) => ({ name: `Follow up with ${nameOf(d)}`, detail: `Invited ${inDays(daysSince(d.invitedAt ?? now, now))} ago, no call booked` }),
};

/** The day's work in the order to do it. New decks come last, because people already waiting on you come first. */
function Today({ due, fresh, first, now, open }: { due: Due[]; fresh: number; first?: { id: string; name: string }; now: number; open: (id: string) => void }) {
  return (
    <section>
      <h2>Today</h2>
      <ol className="today">
        {due.map(({ deal, kind }) => {
          const { name, detail } = TASK[kind](deal, now);
          return (
            <li key={deal.id}>
              <button onClick={() => open(deal.id)}>
                <b>{name}</b>
                <span className="soft">{detail}</span>
              </button>
            </li>
          );
        })}
        {fresh > 0 && first && (
          <li>
            <button onClick={() => open(first.id)}>
              <b>
                Review {fresh} deck{fresh === 1 ? "" : "s"}
              </b>
              <span className="soft">Start with {first.name}</span>
            </button>
          </li>
        )}
        {due.length === 0 && fresh === 0 && <li className="soft">Nothing is waiting on you today.</li>}
      </ol>
    </section>
  );
}

const Empty = ({ desk, choose }: Pick<Props, "desk" | "choose">) => (
  <div className="empty">
    <h1>Which founder should you meet first?</h1>
    <p>Add a few pitch decks. Each one is read, compared with others in its industry and stage, and scored out of 5 with its proof.</p>
    <div className="zone">
      <p>Drop PDF decks here</p>
      <button className="btn main" onClick={choose}>
        Choose files
      </button>
    </div>
    <p>
      No deck to hand?{" "}
      <button className="link" disabled={desk.opening} onClick={() => desk.addSamples()}>
        {desk.opening ? "Opening the decks" : "Try it with six sample decks"}
      </button>
      <span className="soft"> from made-up companies, with saved AI answers.</span>
    </p>
    <p className="soft fine">Decks are saved only in this browser. The slides are sent to Claude, Anthropic’s AI, to be read. Don’t add a deck you aren’t allowed to share.</p>
  </div>
);
