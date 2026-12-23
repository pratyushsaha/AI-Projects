"use client";

import { FALL, SAY, TRUST } from "../../lib/chat";
import { targetsOf } from "../../lib/goals";
import { bombAt, fallResult, UP } from "../../lib/experiments";
import { roundTo, rupees, shortRupees } from "../../lib/money";
import { assessRisk, saidText } from "../../lib/profile";
import type { Player } from "../../lib/types";
import Art from "../art";
import { Choices, Meter, OwnChoice, Title } from "../parts";
import type { Advisor } from "../use-advisor";

/** Asked before the games, so the answer is not coloured by them. */
export function Say({ player, advisor, onPick, onBack }: { player: Player; advisor: Advisor; onPick: (say: number) => void; onBack: () => void }) {
  return (
    <section className="ask">
      <div className="ask-body">
        <Title>When it comes to your money, what sounds most like you?</Title>
        <Choices must topic="say" labels={SAY} picked={player.say} advisor={advisor} onPick={(option) => onPick(option!)} />
        <div className="foot"><button className="link" onClick={onBack}>Back</button></div>
      </div>
      <Art of="rain" />
    </section>
  );
}

/** The question and its choices always belong together, and the figures are the player's own. */
export function Fall({ player, advisor, onPick, onBack }: { player: Player; advisor: Advisor; onPick: (fall: number | null) => void; onBack: () => void }) {
  const goal = [...player.goals].sort((a, b) => a.years - b.years)[0];
  const size = goal ? targetsOf(goal).today : 5_00_000;
  const put = roundTo(size, size >= 10_00_000 ? 1_00_000 : size >= 1_00_000 ? 10_000 : 1_000);
  return (
    <section className="ask">
      <div className="ask-body">
        <Title>{goal ? `You’ve invested ${shortRupees(put)} for “${goal.name}”.` : `You’ve invested ${shortRupees(put)} for something important.`} Four months before you need it, markets fall and it’s worth {shortRupees(put * 0.8)}. What would you do?</Title>
        <Choices topic="fall" labels={FALL} picked={player.fall} advisor={advisor} onPick={(option) => onPick(option)} />
        <div className="foot"><button className="link" onClick={onBack}>Back</button></div>
      </div>
      <Art of="road" />
    </section>
  );
}

export type GameId = "boxes" | "coins" | "crash";
const GAMES: { id: GameId; name: string; line: string }[] = [
  { id: "boxes", name: "Stop in time", line: "Collect money, and stop before it’s gone" },
  { id: "coins", name: "Up or down", line: "How much would you put in?" },
  { id: "crash", name: "The falling market", line: "Your money is dropping. What now?" },
];

/** Choose a game, play it again, and see what happened. */
export function Hub({ player, advisor, onPlay, onChange, onNext, onBack }: { player: Player; advisor: Advisor; onPlay: (id: GameId) => void; onChange: (change: Partial<Player>) => void; onNext: () => void; onBack: () => void }) {
  const { games } = player;
  const r = assessRisk(player);
  const done = r.did.played;
  const replayed = Object.values(games).some((g) => g.length > 1);
  const last = { boxes: games.boxes.at(-1), coins: games.coins.at(-1), crash: games.crash.at(-1) };
  const result = {
    boxes: last.boxes !== undefined && `You opened ${last.boxes} boxes. ${last.boxes >= bombAt(player.seed + games.boxes.length - 1) ? "The money was lost." : "You kept the money."}`,
    coins: last.coins && `You put in ${Math.round(last.coins.often.reduce((a: number, b) => a + b, 0) / 4)}% on average.`,
    crash: last.crash && `You ended with ${rupees(fallResult(player.seed + games.crash.length - 1, last.crash).end)}.`,
  };
  const nextUp = GAMES.find((g) => !games[g.id].length)?.id;
  return (
    <section className="play">
      <div className="play-in">
        <Title>{done ? "That’s how you played" : "Three quick games"}</Title>
        <p className="lead">{done ? "Play any of them again if you like." : "The money is pretend. Play the way you really would."}</p>
        <div className="games">
          {GAMES.map((g, i) => <button key={g.id} className={games[g.id].length ? "tile done" : g.id === nextUp ? "tile next" : "tile"} onClick={() => onPlay(g.id)}><small>Game {i + 1}</small><b>{g.name}</b><span>{result[g.id] || g.line}</span><i>{games[g.id].length ? "Play again" : "Play"}</i></button>)}
        </div>
        {done && (
          <div className="sheet">
            <Meter label="Taking a chance" value={r.did.bold} low="You play it safe" high="You go for it" />
            <Meter label="When things fall" value={r.did.calm} low="You step out" high="You stay in" />
            {replayed && <label className="check"><input type="checkbox" checked={player.useLatest} onChange={(e) => onChange({ useLatest: e.target.checked })} /><span>Use my latest tries. The first ones count otherwise, because they show your instinct best.</span></label>}
            {r.mismatch && (
              <fieldset><legend>You said “{saidText(player)}”, but you played {r.did.score > r.said ? "more boldly" : "more carefully"} than that. Which feels more like you?</legend>
                <div className="chips">{TRUST.map(([id, label]) => <button key={id} className={player.trust === id ? "on" : ""} aria-pressed={player.trust === id} onClick={() => onChange({ trust: id })}>{label}</button>)}</div>
                <OwnChoice topic="trust" advisor={advisor} onPick={(option) => onChange({ trust: TRUST[option!][0] })} />
              </fieldset>
            )}
            <details><summary>Behind the scenes</summary><p>Stopping at 50 boxes pays best on average, so stopping earlier or later shows how you feel about risk. In “Up or down”, the odds never changed, so putting in more when you see results less often shows how much small losses bother you. The falling market counts the most. Short games are rough, so they never decide alone.</p><p>They are based on the Bomb Risk Elicitation Task (Crosetto and Filippin, 2013) and on Gneezy and Potters (1997). The falling market was made for this project. A good result here is luck. Only your choices count, and each win was {Math.round(UP * 100)}%, whatever you did before.</p></details>
          </div>
        )}
        <div className="nav"><button onClick={onBack}>Back</button><button className="primary" disabled={!done || (r.mismatch && !player.trust)} onClick={onNext}>See my portfolio</button></div>
      </div>
    </section>
  );
}
