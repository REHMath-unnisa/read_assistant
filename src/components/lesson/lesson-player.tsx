"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { Lesson, LessonActivity } from "@/content/lessons/lesson-schema";
import { completeLesson } from "@/lib/db/lessons";
import { AudioClipButton } from "./audio-clip-button";

interface MissedItem {
  prompt: string;
  answer: string;
  audioFile?: string;
}

function expectedAnswer(activity: LessonActivity): string {
  return activity.type === "decodable-sentence" ? "" : activity.answer;
}

function reviewPrompt(activity: LessonActivity): string {
  switch (activity.type) {
    case "sound-letter":
      return "Listen to the sound. Type its spelling.";
    case "blend-word":
      return "Blend the sound parts into a word.";
    case "build-word":
      return "Build the word from memory.";
    case "dictation":
      return "Listen to the word. Type what you hear.";
    case "decodable-sentence":
      return "Read this sentence again.";
  }
}

function normalize(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const [activityIndex, setActivityIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [tiles, setTiles] = useState<number[]>([]);
  const [feedback, setFeedback] = useState("");
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [missed, setMissed] = useState<MissedItem[]>([]);
  const [completed, setCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const finishing = useRef(false);

  const activity = lesson.activities[activityIndex];
  const selectedTiles = tiles.map((tileIndex) => activity?.type === "build-word" ? activity.tiles[tileIndex] : "").join("");

  function checkAnswer(provided: string) {
    if (answered || !activity) return;
    const correct = activity.type === "decodable-sentence" ||
      normalize(provided) === normalize(expectedAnswer(activity));
    setAnswered(true);
    setAnswer(provided);
    if (correct) {
      setCorrectCount((count) => count + 1);
      setFeedback("That is right. Keep going.");
    } else {
      setMissed((items) => [
        ...items,
        {
          prompt: reviewPrompt(activity),
          answer: expectedAnswer(activity),
          audioFile: activity.type === "sound-letter"
            ? activity.soundClip
            : activity.type === "dictation"
              ? activity.audioFile
              : undefined,
        },
      ]);
      setFeedback(`Not quite. The answer is ${expectedAnswer(activity)}. This item is ready to review.`);
    }
  }

  function finishLesson() {
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    setSaveError("");
    completeLesson(lesson.id, correctCount, missed)
      .then(() => setCompleted(true))
      .catch(() => {
        finishing.current = false;
        setSaveError("Progress could not be saved on this device. Please try again.");
      })
      .finally(() => setSaving(false));
  }

  function nextActivity() {
    if (activityIndex + 1 >= lesson.activities.length) {
      finishLesson();
      return;
    }
    setActivityIndex((index) => index + 1);
    setAnswer("");
    setTiles([]);
    setFeedback("");
    setAnswered(false);
  }

  if (completed) {
    return (
      <section className="lesson-complete" aria-labelledby="complete-heading">
        <h1 id="complete-heading">Lesson complete</h1>
        <p>You answered {correctCount} of {lesson.activities.length} activities correctly.</p>
        <p>{missed.length > 0 ? `${missed.length} item${missed.length === 1 ? "" : "s"} added to review. They are ready now.` : "No items were added to review."}</p>
        <div className="lesson-actions">
          <Link className="lesson-link" href="/learn"><span aria-hidden="true">←</span> Return to Learn</Link>
          {missed.length > 0 && <Link className="lesson-link" href="/learn#review-heading"><span aria-hidden="true">↻</span> Review items</Link>}
        </div>
      </section>
    );
  }

  if (!activity) {
    return <section><h1>Lesson unavailable</h1><p>This lesson has no activities to show.</p></section>;
  }

  return (
    <section className="lesson-player" aria-labelledby="lesson-heading">
      <Link href="/learn" className="back-link">← Back to Learn</Link>
      <p className="lesson-stage">Stage {lesson.stage} · Sample lesson · Not yet reviewed</p>
      <h1 id="lesson-heading">{lesson.title}</h1>
      <p>{lesson.focus}</p>
      <p className="activity-count">Activity {activityIndex + 1} of {lesson.activities.length}</p>

      <section className="activity-card" aria-labelledby="activity-heading">
        <h2 id="activity-heading">{activity.prompt}</h2>
        {activity.type === "sound-letter" && (
          <>
            <AudioClipButton fileName={activity.soundClip} />
            <div className="choice-buttons">
              {activity.choices.map((choice) => (
                <button type="button" key={choice} disabled={answered} onClick={() => checkAnswer(choice)}>
                  <span aria-hidden="true">○</span> Choose {choice}
                </button>
              ))}
            </div>
          </>
        )}
        {activity.type === "blend-word" && (
          <>
            <p className="sound-parts">{activity.sounds.map((sound, index) => <span key={`${sound}-${index}`}>{sound}</span>)}</p>
            <div className="choice-buttons">
              {activity.choices.map((choice) => (
                <button type="button" key={choice} disabled={answered} onClick={() => checkAnswer(choice)}>
                  <span aria-hidden="true">○</span> Choose {choice}
                </button>
              ))}
            </div>
          </>
        )}
        {activity.type === "build-word" && (
          <>
            <p className="built-word" aria-live="polite">{selectedTiles || "Choose tiles to build the word."}</p>
            <div className="tile-buttons" aria-label="Letter tiles">
              {activity.tiles.map((tile, index) => (
                <button type="button" key={`${tile}-${index}`} disabled={answered || tiles.includes(index)} onClick={() => setTiles((current) => [...current, index])}>
                  <span aria-hidden="true">＋</span> {tile}
                </button>
              ))}
            </div>
            <div className="lesson-actions">
              <button type="button" disabled={answered || tiles.length === 0} onClick={() => setTiles([])}>
                <span aria-hidden="true">↺</span> Clear tiles
              </button>
              <button type="button" disabled={answered || tiles.length === 0} onClick={() => checkAnswer(selectedTiles)}>
                <span aria-hidden="true">✓</span> Check word
              </button>
            </div>
          </>
        )}
        {activity.type === "dictation" && (
          <>
            <AudioClipButton fileName={activity.audioFile} />
            <form className="dictation-form" onSubmit={(event) => {
              event.preventDefault();
              checkAnswer(answer);
            }}>
              <label htmlFor="dictation-answer">Type the word you heard</label>
              <input id="dictation-answer" value={answer} disabled={answered} onChange={(event) => setAnswer(event.target.value)} />
              <button type="submit" disabled={answered || !answer.trim()}><span aria-hidden="true">✓</span> Check word</button>
            </form>
          </>
        )}
        {activity.type === "decodable-sentence" && (
          <>
            <p className="decodable-sentence">{activity.sentence}</p>
            <button type="button" disabled={answered} onClick={() => checkAnswer("read")}>
              <span aria-hidden="true">✓</span> I read the sentence
            </button>
          </>
        )}

        {feedback && <p className="lesson-feedback" role="status" aria-live="polite">{feedback}</p>}
        {answered && (
          <button type="button" className="next-activity" onClick={nextActivity} disabled={saving}>
            <span aria-hidden="true">{activityIndex + 1 === lesson.activities.length ? "✓" : "→"}</span>
            {saving ? "Saving…" : activityIndex + 1 === lesson.activities.length ? "Finish lesson" : "Next activity"}
          </button>
        )}
        {saveError && <p role="alert">{saveError}</p>}
      </section>
    </section>
  );
}
