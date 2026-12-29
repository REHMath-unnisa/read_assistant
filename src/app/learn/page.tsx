"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { lessonCatalog, lessons } from "@/content/lessons";
import { listDueReviewItems, listLessonProgress } from "@/lib/db/lessons";
import type { LessonProgressRecord, ReviewItemRecord } from "@/lib/db/schema";
import { ReviewQueue } from "@/components/lesson/review-queue";

export default function LearnPage() {
  const [progress, setProgress] = useState<LessonProgressRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewItemRecord[]>([]);
  const [loadError, setLoadError] = useState("");

  async function refresh() {
    try {
      const [nextProgress, nextReviews] = await Promise.all([
        listLessonProgress(),
        listDueReviewItems(),
      ]);
      setProgress(nextProgress);
      setReviews(nextReviews);
      setLoadError("");
    } catch {
      setLoadError("Progress could not be loaded from this device.");
    }
  }

  useEffect(() => { queueMicrotask(() => void refresh()); }, []);

  const progressByLesson = new Map(progress.map((item) => [item.lessonId, item]));

  return (
    <section className="learn-page">
      <h1>Learn</h1>
      <p>Choose a short practice lesson. You can stop and return later.</p>
      {lessonCatalog.errors.length > 0 && (
        <p role="alert">Some lesson content could not be checked. Please try again later.</p>
      )}
      {loadError && <p role="alert">{loadError}</p>}
      <div className="lesson-list">
        {lessons.map((lesson) => {
          const saved = progressByLesson.get(lesson.id);
          return (
            <article className="lesson-card" key={lesson.id}>
              <p className="lesson-stage">Stage {lesson.stage}</p>
              <h2>{lesson.title}</h2>
              <p>{lesson.focus}</p>
              <p className="lesson-note">Sample lesson. Not yet reviewed.</p>
              {saved && <p>Completed {saved.attempts} times. Correct answers: {saved.correct}.</p>}
              <Link className="lesson-link" href={`/learn/lesson?id=${encodeURIComponent(lesson.id)}`}>
                <span aria-hidden="true">▶</span> Start lesson
              </Link>
            </article>
          );
        })}
      </div>
      <ReviewQueue items={reviews} onChanged={refresh} />
    </section>
  );
}
