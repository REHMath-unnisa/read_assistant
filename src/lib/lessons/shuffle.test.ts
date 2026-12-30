import { describe, expect, it } from "vitest";
import { isAnswerValueCorrect, shuffleChoices, shuffleTiles } from "./shuffle";

describe("lesson answer order", () => {
  it("shuffles choices without changing their values", () => {
    const choices = ["cat", "dog", "sun"];
    const shuffled = shuffleChoices(choices, () => 0);
    expect(shuffled).not.toEqual(choices);
    expect([...shuffled].sort()).toEqual([...choices].sort());
  });

  it("never starts a tile activity in the correct order", () => {
    const tiles = ["c", "a", "t"];
    const shuffled = shuffleTiles(tiles, () => 0.99);
    expect(shuffled).not.toEqual(tiles);
    expect([...shuffled].sort()).toEqual([...tiles].sort());
  });

  it("checks a selected answer by its value", () => {
    expect(isAnswerValueCorrect("Cat!", "cat")).toBe(true);
    expect(isAnswerValueCorrect("dog", "cat")).toBe(false);
  });
});
