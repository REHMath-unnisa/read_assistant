"use client";

import { useState } from "react";
import { AudioClipButton } from "./audio-clip-button";
import { answerReviewItem } from "@/lib/db/lessons";
import type { ReviewItemRecord } from "@/lib/db/schema";

export function ReviewQueue({
  items,
  onChanged,
}: {
  items: ReviewItemRecord[];
  onChanged: () => Promise<void>;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  async function submit(item: ReviewItemRecord) {
    const answer = answers[item.id] ?? "";
    if (!answer.trim()) {
      setMessage("Type an answer first.");
      return;
    }
    try {
      const correct = await answerReviewItem(item.id, answer);
      setMessage(correct ? "That is right. This item is scheduled for later." : "Not yet. The item is ready to try again.");
      if (correct) setAnswers((current) => ({ ...current, [item.id]: "" }));
      await onChanged();
    } catch {
      setMessage("The review answer could not be saved on this device.");
    }
  }

  return (
    <section className="review-section" aria-labelledby="review-heading">
      <h2 id="review-heading">Review items</h2>
      {items.length === 0 ? (
        <p>No review items are due. Missed lesson items are ready to practise right away.</p>
      ) : (
        <ul className="review-list">
          {items.map((item) => (
            <li className="review-card" key={item.id}>
              <p>{item.prompt}</p>
              {item.audioFile && <AudioClipButton fileName={item.audioFile} />}
              <label htmlFor={`review-${item.id}`}>Your answer</label>
              <input
                id={`review-${item.id}`}
                value={answers[item.id] ?? ""}
                onChange={(event) => setAnswers((current) => ({ ...current, [item.id]: event.target.value }))}
              />
              <p>Review box {item.box} of 5</p>
              <button type="button" onClick={() => void submit(item)}>
                <span aria-hidden="true">✓</span> Check answer
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && <p role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
