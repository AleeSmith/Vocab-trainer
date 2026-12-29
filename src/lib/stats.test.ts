import { describe, expect, it } from "vitest";
import { accuracySeries, linePaths, shortDay, summary, type DayStat } from "./stats";

const days: DayStat[] = [
  { day: "2026-12-28", answers: 10, correct: 8, learned: 5 },
  { day: "2026-12-29", answers: 0, correct: 0, learned: 5 },
  { day: "2026-12-30", answers: 4, correct: 1, learned: 7 },
];

describe("stats", () => {
  it("accuracy uses null for empty days", () => {
    expect(accuracySeries(days)).toEqual([80, null, 25]);
  });
  it("summary", () => {
    expect(summary(days)).toEqual({ answers: 14, correct: 9, accuracy: 64, activeDays: 2, learnedNow: 7, learnedGain: 2 });
    expect(summary([]).accuracy).toBeNull();
  });
  it("shortDay", () => expect(shortDay("2026-12-30")).toBe("30.12"));
  it("linePaths breaks the line at gaps", () => {
    const p = linePaths([100, null, 0], 100, 50, 100);
    expect(p).toEqual(["M0.0 0.0", "M100.0 50.0"]);
    expect(linePaths([], 10, 10, 100)).toEqual([]);
  });
});
