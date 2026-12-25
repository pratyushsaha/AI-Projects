import { useState } from "react";
import { csv, statusText } from "../lib/handoff";
import { askText, mapKey, nameOf, peersOf, placeOf, scoreOf, topPicks } from "../lib/rules";
import { type Deal, SECTORS, STAGES } from "../lib/types";
import { download, Link, SHORT, working } from "./bits";
import type { DeskState } from "./use-desk";

type Props = { desk: DeskState; open: (id: string) => void; openId: string | null; choose: () => void };
type Facet = { name: string; of: (d: Deal) => string | null; order: string[] };

const FACETS: Facet[] = [
  { name: "Sector", of: (d) => (d.reading?.sector ? SHORT[d.reading.sector] : null), order: SECTORS.map((s) => SHORT[s]) },
  { name: "Stage", of: (d) => d.reading?.stage ?? null, order: [...STAGES] },
  { name: "Sells to", of: (d) => d.reading?.sells_to ?? null, order: ["Businesses", "Consumers", "Governments"] },
];

/** Adds up asks in one currency at a time. Exchange rates move, so it doesn't convert. */
function raising(deals: Deal[]) {
  const asks = deals.map((d) => d.reading?.ask);
  const sum = (unit: string) => asks.reduce((a, x) => a + (x?.unit === unit ? x.amount : 0), 0);
  const crore = sum("INR crore") + sum("INR lakh") / 100;
  const parts = [crore ? `₹${crore.toLocaleString("en-IN", { maximumFractionDigits: 1 })} Cr` : "", sum("USD million") ? `$${sum("USD million")}M` : ""].filter(Boolean);
  return { total: parts.join(" + ") || "None yet", missing: deals.filter((d) => d.reading && !d.reading.ask).length };
}

export function Deals({ desk, open, openId, choose }: Props) {
  const [filter, setFilter] = useState<Record<string, string>>({});
  if (desk.deals.length === 0) return <Empty desk={desk} choose={choose} />;

  const pick = (id: string) => desk.choices.find((c) => c.deal === id)?.pick;
  const status = (d: Deal) => statusText(d, pick(d.id));
  const decided = desk.deals.filter((d) => pick(d.id) !== undefined || d.outcome).map((d) => d.id);
  const picks = topPicks(desk.scored, desk.weights, decided);
  const shown = desk.deals.filter((d) => FACETS.every((f) => !filter[f.name] || f.of(d) === filter[f.name]));
  const score = (d: Deal) => desk.scored.find((s) => s.id === d.id);
  const sorted = [...shown].sort((a, b) => {
    const [x, y] = [score(a), score(b)];
    return (y ? scoreOf(y, desk.weights) : -1) - (x ? scoreOf(x, desk.weights) : -1);
  });
  const money = raising(desk.deals);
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

      {read.length > 0 && (
        <section className="strip" aria-label="Pipeline at a glance">
          <div>
            <h2>Raising</h2>
            <p className="figure">{money.total}</p>
            <p className="soft">
              {read.length} {read.length === 1 ? "deck" : "decks"} read{money.missing > 0 && `, ${money.missing} with no amount`}
            </p>
          </div>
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
              const peers = peersOf(s, desk.scored).length;
              return (
                <button key={s.id} className="pick" aria-pressed={openId === s.id} onClick={() => open(s.id)}>
                  <span className="name">
                    {s.name}
                    <span>{scoreOf(s, desk.weights).toFixed(1)}</span>
                  </span>
                  <span className="soft">{s.reading.what}</span>
                  <span>{s.deal.card?.for}</span>
                  <span className="tag">{secondLook && desk.choices.length > 0 ? "A second look, outside your usual picks" : peers ? `${placeOf(s, desk.scored, desk.weights)} of ${peers + 1} among its peers` : "No peers to compare with yet"}</span>
                </button>
              );
            })}
          </div>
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
                <th>Peers</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((d) => {
                const s = score(d);
                const peers = s ? peersOf(s, desk.scored).length : 0;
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
                    <td>{s && (peers ? `${placeOf(s, desk.scored, desk.weights)} of ${peers + 1}` : "None yet")}</td>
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
                        <span className={`status ${going ? "going" : status(d) === "To review" ? "todo" : pick(d.id) || d.outcome === "ahead" ? "yes" : ""}`} role={going ? "status" : undefined}>
                          {going || status(d)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
                    {m.market}. {m.growth}. <Link source={m.market_source} />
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
      <button className="link" onClick={() => desk.addSamples()}>
        Try it with six sample decks
      </button>
      <span className="soft"> from made-up companies.</span>
    </p>
    <p className="soft fine">Decks are saved only in this browser. The slides are sent to Claude, Anthropic’s AI, to be read. Don’t add a deck you aren’t allowed to share.</p>
  </div>
);
