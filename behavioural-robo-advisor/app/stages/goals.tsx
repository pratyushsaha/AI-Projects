"use client";

import { useEffect, useRef, useState } from "react";
import { FIXED, QUESTION_COUNT, QUESTIONS, type Topic } from "../../lib/questions";
import type { StepInput } from "../../lib/steps";
import type { Player, Trace } from "../../lib/types";
import type { Advice } from "../use-advisor";

type Question = { topic: Topic; text: string; why?: string; by: "AI" | "Prewritten" | "Code" };

export default function Goals({ player, ask, log, onAnswer, onDone }: { player: Player; ask: (input: StepInput) => Promise<Advice>; log: (part: string, entry: Trace) => void; onAnswer: (topic: Topic, option: number) => void; onDone: () => void }) {
  const asked = player.answers.length;
  const [latest, setQuestion] = useState<Question | null>(null);
  // Hide a question as soon as it is answered, so a double click cannot answer it twice.
  const question = latest && !player.answers.some((a) => a.topic === latest.topic) ? latest : null;
  const requested = useRef(-1);

  useEffect(() => {
    if (requested.current === asked) return;
    requested.current = asked;
    if (asked === QUESTION_COUNT) return onDone();
    if (asked < FIXED.length) {
      const topic = FIXED[asked];
      setQuestion({ topic, text: QUESTIONS[topic].question, by: "Code" });
      return;
    }
    setQuestion(null);
    void ask({ step: "question", player }).then((advice) => setQuestion({ topic: advice.topic!, text: advice.text, why: advice.why, by: advice.by }));
  }, [asked, player, ask, onDone]);

  return (
    <section className="stage">
      <p className="step">Goals: question {Math.min(asked + 1, QUESTION_COUNT)} of {QUESTION_COUNT}</p>
      <div aria-live="polite">
        <h1 tabIndex={-1} className="question">{question ? question.text : "Choosing your next question"}</h1>
        {question?.by === "AI" && <p className="why"><b className="by AI">AI</b> {question.why}</p>}
      </div>
      {question && (
        <div className="options">
          {QUESTIONS[question.topic].options.map((label, i) => (
            <button key={label} onClick={() => { log("Goals", { by: "Code", text: `Saved your answer: ${label}.` }); onAnswer(question.topic, i); }}>{label}</button>
          ))}
        </div>
      )}
    </section>
  );
}
