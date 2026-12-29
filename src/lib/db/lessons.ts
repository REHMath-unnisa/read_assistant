import { db } from "./database";
import type { LessonProgressRecord, ReviewItemRecord } from "./schema";
import { createReviewItem, isReviewAnswerCorrect, updateReviewAnswer } from "@/lib/lessons/review-schedule";

export async function listLessonProgress(): Promise<LessonProgressRecord[]> {
  return db.lessonProgress.toArray();
}

export async function listDueReviewItems(now = Date.now()): Promise<ReviewItemRecord[]> {
  return db.reviewItems.where("dueAt").belowOrEqual(now).sortBy("dueAt");
}

export async function completeLesson(
  lessonId: string,
  correctCount: number,
  missed: Array<{ prompt: string; answer: string; audioFile?: string }>,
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
    await db.reviewItems.bulkPut(
      missed.map((item) =>
        createReviewItem(lessonId, item.prompt, item.answer, crypto.randomUUID(), {
          audioFile: item.audioFile,
        }),
      ),
    );
  });
}

export async function answerReviewItem(id: string, answer: string): Promise<boolean> {
  const item = await db.reviewItems.get(id);
  if (!item) return false;
  const updated = updateReviewAnswer(item, answer);
  await db.reviewItems.put(updated);
  return isReviewAnswerCorrect(item, answer);
}
