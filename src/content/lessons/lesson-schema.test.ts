import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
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
    for (const lesson of lessonCatalog.lessons) {
      const buildActivity = lesson.activities.find((activity) => activity.type === "build-word");
      expect(buildActivity?.type).toBe("build-word");
      if (buildActivity?.type === "build-word") {
        expect(buildActivity.prompt).toBe("Build the word.");
        expect(buildActivity.prompt.toLowerCase()).not.toContain(buildActivity.answer.toLowerCase());
        expect(existsSync(join(process.cwd(), "public", "audio", buildActivity.audioFile))).toBe(true);
      }
    }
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
