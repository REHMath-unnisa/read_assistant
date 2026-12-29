import { describe, expect, it } from "vitest";
import { lessonCatalog } from "./index";
import { validateLesson } from "./lesson-schema";
import stageOne from "./01-short-vowels-cvc.json";
import schema from "./lesson.schema.json";

describe("phonics lesson content", () => {
  it("validates all eight complete sample lessons in stage order", () => {
    expect(lessonCatalog.errors).toEqual([]);
    expect(lessonCatalog.lessons).toHaveLength(8);
    expect(lessonCatalog.lessons.every((lesson) => lesson.reviewed === false)).toBe(true);
    expect(schema.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
    expect(schema.required).toContain("activities");
  });

  it("rejects a decodable sentence that uses a word not yet taught", () => {
    const invalidLesson = {
      ...stageOne,
      activities: stageOne.activities.map((activity) =>
        activity.type === "decodable-sentence"
          ? { ...activity, sentence: "The dragon sat." }
          : activity,
      ),
    };
    expect(validateLesson(invalidLesson).join(" ")).toContain("dragon");
  });
});
