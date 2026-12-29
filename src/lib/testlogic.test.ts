import { describe, expect, it } from "vitest";
import { toPercent } from "./testlogic";

describe("toPercent", () => {
  it("rounds and handles an empty test", () => {
    expect(toPercent(1, 3)).toBe(33);
    expect(toPercent(0, 0)).toBe(0);
  });
});
