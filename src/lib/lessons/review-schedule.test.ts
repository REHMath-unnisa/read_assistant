import { describe, expect, it } from "vitest";
import { lessonCatalog } from "../../content/lessons";
import {
  createReviewItem,
  groupReviewItemsByStage,
  migrateLegacyReviewItems,
  reconcileReviewItems,
  updateReviewAnswer,
} from "./review-schedule";

const question = {
  lessonId: "short-vowels-cvc",
  activityId: "blend-word",
  questionId: "response",
  prompt: "Blend the sound parts into a word.",
  answer: "cat",
  choices: ["cat", "dog", "sun"],
};

describe("review counts and migration", () => {
  it("creates one stable review item with a wrong-answer count", () => {
    expect(createReviewItem(question, 2)).toEqual({
      id: "short-vowels-cvc:blend-word:response",
      ...question,
      wrongCount: 2,
    });
  });

  it("adds one for each wrong review answer", () => {
    const item = createReviewItem(question);
    expect(updateReviewAnswer(item, "dog")?.wrongCount).toBe(2);
  });

  it("subtracts one for a correct review answer", () => {
    const item = createReviewItem(question, 3);
    expect(updateReviewAnswer(item, "Cat!")?.wrongCount).toBe(2);
  });

  it("removes an item when its last wrong answer is corrected", () => {
    expect(updateReviewAnswer(createReviewItem(question), "cat")).toBeNull();
  });

  it("merges legacy duplicates by stable lesson, activity, and question ids", () => {
    const migrated = migrateLegacyReviewItems([
      { id: "old-1", lessonId: question.lessonId, prompt: question.prompt, answer: "cat" },
      { id: "old-2", lessonId: question.lessonId, prompt: question.prompt, answer: "cat" },
    ], lessonCatalog.lessons);

    expect(migrated).toHaveLength(1);
    expect(migrated[0]).toMatchObject({
      id: "short-vowels-cvc:blend-word:response",
      activityId: "blend-word",
      questionId: "response",
      wrongCount: 2,
      choices: ["cat", "dog", "sun"],
    });
  });

  it("groups questions by stage and excludes empty stages", () => {
    const first = createReviewItem(question);
    const second = createReviewItem({
      ...question,
      lessonId: "consonant-digraphs",
      activityId: "build-word",
      choices: undefined,
    });
    expect(groupReviewItemsByStage([first, second], [
      { lessonId: "short-vowels-cvc", stage: 1, title: "Short vowels and CVC words" },
      { lessonId: "consonant-digraphs", stage: 2, title: "Consonant digraphs" },
      { lessonId: "consonant-blends", stage: 3, title: "Consonant blends" },
    ])).toEqual([
      { stage: 1, title: "Short vowels and CVC words", items: [first] },
      { stage: 2, title: "Consonant digraphs", items: [second] },
    ]);
  });

  it("restores review content from matching lesson ids and removes unmatched items", () => {
    const stale = {
      ...createReviewItem(question, 4),
      prompt: "Build the word from memory.",
      answer: "wrong",
      choices: ["wrong"],
    };
    const unmatched = {
      ...createReviewItem(question),
      id: "short-vowels-cvc:missing-activity:response",
      activityId: "missing-activity",
    };

    const reconciled = reconcileReviewItems([stale, unmatched], lessonCatalog.lessons);
    expect(reconciled.items).toHaveLength(1);
    expect(reconciled.items[0]).toMatchObject({
      id: "short-vowels-cvc:blend-word:response",
      answer: "cat",
      choices: ["cat", "dog", "sun"],
      wrongCount: 4,
    });
    expect(reconciled.items[0].prompt).not.toBe(stale.prompt);
    expect(reconciled.removedIds).toEqual([unmatched.id]);
  });
});
