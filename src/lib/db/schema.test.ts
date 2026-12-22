import { describe, expect, it } from "vitest";
import { defaultSettings } from "./schema";

describe("reading settings", () => {
  it("uses accessible default values", () => {
    expect(defaultSettings.fontSize).toBe(20);
    expect(defaultSettings.letterSpacing).toBe(0.05);
    expect(defaultSettings.wordSpacing / defaultSettings.letterSpacing).toBeCloseTo(3.5, 2);
    expect(defaultSettings.lineHeight).toBeGreaterThanOrEqual(1.5);
    expect(defaultSettings.lineHeight).toBeLessThanOrEqual(2);
  });
});
