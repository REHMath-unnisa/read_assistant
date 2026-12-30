import type { ReviewItemRecord } from "@/lib/db/schema";
import type { Lesson, LessonActivity } from "@/content/lessons/lesson-schema";

export interface ReviewQuestion {
  lessonId: string;
  activityId: string;
  questionId: string;
  prompt: string;
  answer: string;
  choices?: string[];
  audioFile?: string;
}

export function reviewItemId(lessonId: string, activityId: string, questionId: string): string {
  return `${lessonId}:${activityId}:${questionId}`;
}

export function createReviewItem(question: ReviewQuestion, wrongCount = 1): ReviewItemRecord {
  return {
    id: reviewItemId(question.lessonId, question.activityId, question.questionId),
    lessonId: question.lessonId,
    activityId: question.activityId,
    questionId: question.questionId,
    prompt: question.prompt,
    answer: question.answer,
    ...(question.choices ? { choices: question.choices } : {}),
    ...(question.audioFile ? { audioFile: question.audioFile } : {}),
    wrongCount,
  };
}

export function updateReviewAnswer(
  item: ReviewItemRecord,
  answer: string,
): ReviewItemRecord | null {
  if (!isReviewAnswerCorrect(item, answer)) {
    return { ...item, wrongCount: item.wrongCount + 1 };
  }
  if (item.wrongCount <= 1) return null;
  return { ...item, wrongCount: item.wrongCount - 1 };
}

export function isReviewAnswerCorrect(item: ReviewItemRecord, answer: string): boolean {
  return normalizeAnswer(answer) === normalizeAnswer(item.answer);
}

export function reviewActivityLabel(activity: LessonActivity): string {
  switch (activity.type) {
    case "sound-letter":
      return "Hear the sound and choose its spelling";
    case "blend-word":
      return "Blend the sounds";
    case "build-word":
      return "Build the word";
    case "dictation":
      return "Spell the word you hear";
    case "decodable-sentence":
      return "Read the sentence aloud";
  }
}

export function reconcileReviewItems(
  items: readonly ReviewItemRecord[],
  lessons: readonly Lesson[],
): { items: ReviewItemRecord[]; removedIds: string[] } {
  const reconciled: ReviewItemRecord[] = [];
  const removedIds: string[] = [];

  for (const item of items) {
    const lesson = lessons.find((candidate) => candidate.id === item.lessonId);
    const activity = lesson?.activities.find((candidate) => candidate.type === item.activityId);
    const expectedId = reviewItemId(item.lessonId, item.activityId, item.questionId);

    if (!lesson || !activity || item.questionId !== "response" || item.id !== expectedId) {
      removedIds.push(item.id);
      continue;
    }

    const answer = activity.type === "decodable-sentence" ? activity.sentence : activity.answer;
    const choices = activity.type === "sound-letter" || activity.type === "blend-word"
      ? activity.choices
      : undefined;
    const audioFile = activity.type === "sound-letter"
      ? activity.soundClip
      : activity.type === "build-word" || activity.type === "dictation"
        ? activity.audioFile
        : undefined;

    reconciled.push(createReviewItem({
      lessonId: lesson.id,
      activityId: activity.type,
      questionId: item.questionId,
      prompt: activity.prompt,
      answer,
      ...(choices ? { choices } : {}),
      ...(audioFile ? { audioFile } : {}),
    }, Number.isInteger(item.wrongCount) && item.wrongCount > 0 ? item.wrongCount : 1));
  }

  return { items: reconciled, removedIds };
}

export function groupReviewItemsByStage(
  items: readonly ReviewItemRecord[],
  stages: readonly { lessonId: string; stage: number; title: string }[],
): Array<{ stage: number; title: string; items: ReviewItemRecord[] }> {
  return stages
    .map(({ lessonId, stage, title }) => ({
      stage,
      title,
      items: items.filter((item) => item.lessonId === lessonId),
    }))
    .filter((group) => group.items.length > 0);
}

interface LegacyReviewItem {
  id: string;
  lessonId: string;
  prompt: string;
  answer: string;
  audioFile?: string;
  choices?: string[];
  activityId?: string;
  questionId?: string;
  wrongCount?: number;
}

const oldReviewPrompts: Record<string, LessonActivity["type"]> = {
  "Listen to the sound. Type its spelling.": "sound-letter",
  "Blend the sound parts into a word.": "blend-word",
  "Build the word from memory.": "build-word",
  "Listen to the word. Type what you hear.": "dictation",
  "Read this sentence again.": "decodable-sentence",
};

export function migrateLegacyReviewItems(
  items: readonly LegacyReviewItem[],
  lessons: readonly Lesson[],
): ReviewItemRecord[] {
  const merged = new Map<string, ReviewItemRecord>();

  for (const oldItem of items) {
    const activityId = oldItem.activityId ?? oldReviewPrompts[oldItem.prompt];
    const lesson = lessons.find((candidate) => candidate.id === oldItem.lessonId);
    const activity = lesson?.activities.find((candidate) => candidate.type === activityId);
    const stableActivityId = activityId ?? `legacy-${slug(oldItem.prompt)}`;
    const questionId = oldItem.questionId ?? "response";
    const storedCount = oldItem.wrongCount ?? 0;
    const count = Number.isInteger(storedCount) && storedCount > 0 ? storedCount : 1;
    const choices = oldItem.choices ?? (
      activity?.type === "sound-letter" || activity?.type === "blend-word"
        ? activity.choices
        : undefined
    );
    const migrated = createReviewItem({
      lessonId: oldItem.lessonId,
      activityId: stableActivityId,
      questionId,
      prompt: oldItem.prompt,
      answer: oldItem.answer,
      ...(choices ? { choices } : {}),
      ...(oldItem.audioFile ? { audioFile: oldItem.audioFile } : {}),
    }, count);
    const existing = merged.get(migrated.id);
    if (existing) {
      existing.wrongCount += migrated.wrongCount;
      existing.choices ??= migrated.choices;
      existing.audioFile ??= migrated.audioFile;
    } else {
      merged.set(migrated.id, migrated);
    }
  }

  return [...merged.values()];
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "question";
}

function normalizeAnswer(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}
