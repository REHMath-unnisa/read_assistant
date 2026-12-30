import { describe, expect, it } from "vitest";
import { compareSentenceWords } from "./sentence-comparison";

describe("sentence reading comparison", () => {
  it("ignores capital letters and punctuation", () => {
    expect(compareSentenceWords("The cat sat.", "the CAT sat")).toMatchObject({ allMatched: true });
  });

  it("accepts true homophones but still reports the expected spelling", () => {
    expect(compareSentenceWords("Their cat went to the sea.", "There cat went two the see.")).toEqual({
      words: [
        { expected: "Their", heard: "There", status: "matched" },
        { expected: "cat", heard: "cat", status: "matched" },
        { expected: "went", heard: "went", status: "matched" },
        { expected: "to", heard: "two", status: "matched" },
        { expected: "the", heard: "the", status: "matched" },
        { expected: "sea", heard: "see", status: "matched" },
      ],
      allMatched: true,
    });
    expect(compareSentenceWords("The cat sat.", "The cap sat.").allMatched).toBe(false);
  });

  it("marks a missing word", () => {
    expect(compareSentenceWords("The cat sat.", "The cat").words).toContainEqual({
      expected: "sat",
      status: "missed",
    });
  });

  it("marks a different or extra word without using colour", () => {
    const result = compareSentenceWords("The cat sat.", "The cap sat today.");
    expect(result.allMatched).toBe(false);
    expect(result.words).toContainEqual({ expected: "cat", heard: "cap", status: "different" });
    expect(result.words).toContainEqual({ expected: "", heard: "today", status: "different" });
  });

  it("does not count an empty transcript as correct", () => {
    expect(compareSentenceWords("The cat sat.", "").allMatched).toBe(false);
  });
});
