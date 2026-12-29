import { describe, expect, it } from "vitest";
import { createReviewItem, updateReviewAnswer } from "./review-schedule";

describe("five-box review schedule", () => {
  it("makes missed lesson items available right away", () => {
    expect(createReviewItem("lesson", "Spell cat", "cat", "item", { now: 123 })).toEqual({
      id: "item",
      lessonId: "lesson",
      prompt: "Spell cat",
      answer: "cat",
      box: 1,
      dueAt: 123,
    });
  });

  it("keeps the recorded clip attached to an audio review item", () => {
    expect(createReviewItem("lesson", "Listen and spell", "cat", "item", {
      audioFile: "word-cat.wav",
      now: 123,
    })).toMatchObject({ audioFile: "word-cat.wav", dueAt: 123 });
  });

  it("moves correct answers forward and schedules the next review", () => {
    const first = createReviewItem("lesson", "Spell cat", "cat", "item", { now: 1000 });
    const next = updateReviewAnswer(first, "Cat!", 1000);
    expect(next.box).toBe(2);
    expect(next.dueAt).toBe(1000 + 3 * 24 * 60 * 60 * 1000);
  });

  it("returns an incorrect answer to box one and makes it due now", () => {
    const item = { ...createReviewItem("lesson", "Spell cat", "cat", "item", { now: 1000 }), box: 4 as const };
    expect(updateReviewAnswer(item, "dog", 2000)).toMatchObject({ box: 1, dueAt: 2000 });
  });

  it("keeps box five as the highest level", () => {
    const item = { ...createReviewItem("lesson", "Spell cat", "cat", "item", { now: 1000 }), box: 5 as const };
    expect(updateReviewAnswer(item, "cat", 1000)).toMatchObject({
      box: 5,
      dueAt: 1000 + 30 * 24 * 60 * 60 * 1000,
    });
  });
});
