import type { ReviewItemRecord } from "@/lib/db/schema";

const daysUntilDueByBox: Record<ReviewItemRecord["box"], number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};
const dayInMilliseconds = 24 * 60 * 60 * 1000;

export function createReviewItem(
  lessonId: string,
  prompt: string,
  answer: string,
  id: string,
  options: { audioFile?: string; now?: number } = {},
): ReviewItemRecord {
  return {
    id,
    lessonId,
    prompt,
    answer,
    ...(options.audioFile ? { audioFile: options.audioFile } : {}),
    box: 1,
    dueAt: options.now ?? Date.now(),
  };
}

export function updateReviewAnswer(
  item: ReviewItemRecord,
  answer: string,
  now = Date.now(),
): ReviewItemRecord {
  const correct = isReviewAnswerCorrect(item, answer);
  if (!correct) return { ...item, box: 1, dueAt: now };

  const box = Math.min(5, item.box + 1) as ReviewItemRecord["box"];
  return { ...item, box, dueAt: now + daysUntilDueByBox[box] * dayInMilliseconds };
}

export function isReviewAnswerCorrect(item: ReviewItemRecord, answer: string): boolean {
  return normalizeAnswer(answer) === normalizeAnswer(item.answer);
}

function normalizeAnswer(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}
