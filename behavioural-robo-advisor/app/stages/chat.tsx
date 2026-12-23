"use client";

import { CHAT, optionsOf, type Topic, TOPICS } from "../../lib/chat";
import type { Answer, Player } from "../../lib/types";
import Art, { type Drawing } from "../art";
import { Choices, Title } from "../parts";
import type { Advisor } from "../use-advisor";

/** One friendly question at a time. What the answers mean is never shown here, because it would change what people say. */
export default function Chat({ index, player, advisor, back, onAnswer, onBack }: { index: number; player: Player; advisor: Advisor; /** The AI's reply to the last typed answer. */ back?: string; onAnswer: (answer: Answer, back?: string) => void; onBack: () => void }) {
  const topic: Topic = TOPICS[index];
  const answer = player.answers.find((a) => a.topic === topic);
  const before = index > 0 ? player.answers.find((a) => a.topic === TOPICS[index - 1]) : undefined;
  const reply = before && (before.typed ? back : before.option !== null ? optionsOf(before.topic)[before.option].back : undefined);
  return (
    <section className="ask">
      <div className="ask-body">
        <div className="talk">
          {before && <p className="mine">{before.typed ?? (before.option !== null && optionsOf(before.topic)[before.option].label)}</p>}
          {reply && <p className="theirs">{reply}</p>}
        </div>
        <Title>{CHAT[topic].ask}</Title>
        <Choices topic={topic} labels={optionsOf(topic).map((o) => o.label)} picked={answer?.option ?? null} typed={answer?.typed} advisor={advisor} onPick={(option, words) => onAnswer(words ? { topic, option, typed: words.typed, heard: words.heard.heard } : { topic, option }, words?.heard.back)} />
        <div className="foot"><button className="link" onClick={onBack}>Back</button><span className="dots" aria-label={`Question ${index + 1} of ${TOPICS.length}`}>{TOPICS.map((t, i) => <i key={t} className={i <= index ? "on" : ""} />)}</span></div>
      </div>
      <Art of={topic as Drawing} />
    </section>
  );
}
