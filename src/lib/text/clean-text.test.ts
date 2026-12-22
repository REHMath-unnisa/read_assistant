import { describe, expect, it } from "vitest";
import { cleanText, splitSentences } from "./clean-text";
import { splitSyllables } from "./word-help";

describe("reader text helpers", () => {
  it("joins broken line wraps", () => {
    expect(cleanText("The cat sat\non the mat.\nIt was calm."))
      .toBe("The cat sat on the mat.\nIt was calm.");
  });

  it("splits complete sentences", () => {
    expect(splitSentences("The cat sat. It ran!")).toEqual(["The cat sat.", "It ran!"]);
  });

  it("returns a simple syllable split", () => {
    expect(splitSyllables("friend")).toContain("-");
  });
});
