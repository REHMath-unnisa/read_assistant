import { db } from "./database";
import type { LessonProgressRecord, LessonRecordingRecord, ReviewItemRecord } from "./schema";
import { lessons } from "@/content/lessons";
import {
  createReviewItem,
  isReviewAnswerCorrect,
  reconcileReviewItems,
  reviewItemId,
  updateReviewAnswer,
  type ReviewQuestion,
} from "@/lib/lessons/review-schedule";

export async function listLessonProgress(): Promise<LessonProgressRecord[]> {
  return db.lessonProgress.toArray();
}

export async function listReviewItems(): Promise<ReviewItemRecord[]> {
  return db.transaction("rw", db.reviewItems, async () => {
    const stored = await db.reviewItems.toArray();
    const { items, removedIds } = reconcileReviewItems(stored, lessons);
    if (removedIds.length > 0) await db.reviewItems.bulkDelete(removedIds);
    if (items.length > 0) await db.reviewItems.bulkPut(items);
    return items;
  });
}

export async function completeLesson(
  lessonId: string,
  correctCount: number,
  missed: ReviewQuestion[],
): Promise<void> {
  await db.transaction("rw", db.lessonProgress, db.reviewItems, async () => {
    const current = await db.lessonProgress.get(lessonId);
    const progress: LessonProgressRecord = {
      lessonId,
      attempts: (current?.attempts ?? 0) + 1,
      correct: (current?.correct ?? 0) + correctCount,
      lastSeen: Date.now(),
    };
    await db.lessonProgress.put(progress);
    for (const item of missed) {
      const question = { ...item, lessonId };
      const existing = await db.reviewItems.get(reviewItemId(lessonId, item.activityId, item.questionId));
      const reviewItem = createReviewItem(
        question,
        (existing?.wrongCount ?? 0) + 1,
      );
      await db.reviewItems.put(reviewItem);
    }
  });
}

export async function answerReviewItem(id: string, answer: string): Promise<boolean | null> {
  return db.transaction("rw", db.reviewItems, async () => {
    const item = await db.reviewItems.get(id);
    if (!item) return null;
    const updated = updateReviewAnswer(item, answer);
    if (updated) await db.reviewItems.put(updated);
    else await db.reviewItems.delete(id);
    return isReviewAnswerCorrect(item, answer);
  });
}

export async function saveLessonRecording(
  lessonId: string,
  activityId: string,
  audio: Blob,
): Promise<void> {
  const record: LessonRecordingRecord = {
    id: reviewItemId(lessonId, activityId, "recording"),
    lessonId,
    activityId,
    audio,
    updatedAt: Date.now(),
  };
  await db.lessonRecordings.put(record);
}

export async function getLessonRecording(
  lessonId: string,
  activityId: string,
): Promise<LessonRecordingRecord | undefined> {
  return db.lessonRecordings.get(reviewItemId(lessonId, activityId, "recording"));
}

export async function deleteLessonRecording(lessonId: string, activityId: string): Promise<void> {
  await db.lessonRecordings.delete(reviewItemId(lessonId, activityId, "recording"));
}
