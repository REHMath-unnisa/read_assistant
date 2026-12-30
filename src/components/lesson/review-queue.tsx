"use client";

import { useState } from "react";
import { lessons } from "@/content/lessons";
import { answerReviewItem } from "@/lib/db/lessons";
import { groupReviewItemsByStage, reviewActivityLabel } from "@/lib/lessons/review-schedule";
import type { ReviewItemRecord } from "@/lib/db/schema";
import { LessonPlayer } from "./lesson-player";

export function ReviewQueue({
  items,
  onChanged,
}: {
  items: ReviewItemRecord[];
  onChanged: () => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const stages = lessons.map(({ id, stage, title }) => ({ lessonId: id, stage, title }));
  const groups = groupReviewItemsByStage(items, stages);

  async function submit(item: ReviewItemRecord, answer: string) {
    const correct = await answerReviewItem(item.id, answer);
    if (correct === null) {
      setMessage("This item is no longer on the review list.");
      await onChanged();
      return;
    }
    setMessage(correct ? "That is right. The missed count went down by one." : "Not quite. The missed count went up by one.");
    await onChanged();
  }

  return (
    <section className="review-section" aria-labelledby="review-heading">
      <h2 id="review-heading">Review items</h2>
      {groups.length === 0 ? (
        <p>Nothing needs review right now. You can practise any lesson at any time.</p>
      ) : (
        <div className="review-stage-list">
          {groups.map((group) => (
            <details className="review-stage-card" key={group.stage}>
              <summary className="review-stage-summary">
                <span><strong>Stage {group.stage}:</strong> {group.title}</span>
                <span>{group.items.length} question{group.items.length === 1 ? "" : "s"}</span>
              </summary>
              <ul className="review-list">
                {group.items.map((item) => {
                  const lesson = lessons.find((candidate) => candidate.id === item.lessonId);
                  const activityIndex = lesson?.activities.findIndex((candidate) => candidate.type === item.activityId) ?? -1;
                  const activity = lesson?.activities[activityIndex];
                  if (!lesson || !activity || activityIndex < 0) return null;

                  return (
                    <li className="review-card" key={`${item.id}:${item.wrongCount}`}>
                      <p className="review-question">
                        <strong>Activity {activityIndex + 1}: {reviewActivityLabel(activity)}</strong>
                        {item.wrongCount > 2 && (
                          <span className="review-count-badge" aria-label={`Missed ${item.wrongCount} times`}>
                            {item.wrongCount}
                          </span>
                        )}
                      </p>
                      <LessonPlayer
                        lesson={lesson}
                        reviewItem={item}
                        onReviewAnswer={(answer) => submit(item, answer)}
                      />
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </div>
      )}
      {message && <p role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
