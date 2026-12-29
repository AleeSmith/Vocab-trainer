import { describe, expect, it } from "vitest";
import { cleanMistakes, countDay, directionOf, updateMistakes, visibleStreak } from "./logic";

const noon = new Date("2026-12-30T12:00:00").getTime();

describe("quiz logic", () => {
  it("directionOf", () => {
    expect(directionOf("en2az")).toBe("enaz");
    expect(directionOf("writeaz")).toBe("enaz");
    expect(directionOf("az2en")).toBe("azen");
    expect(directionOf("write")).toBe("azen");
  });
  it("streak grows on consecutive days and resets after a gap", () => {
    expect(countDay({ day: "2026-12-29", count: 3 }, noon)).toEqual({ day: "2026-12-30", count: 4 });
    expect(countDay({ day: "2026-12-30", count: 3 }, noon)).toEqual({ day: "2026-12-30", count: 3 });
    expect(countDay({ day: "2026-12-20", count: 9 }, noon)).toEqual({ day: "2026-12-30", count: 1 });
    expect(countDay({ day: "", count: 0 }, noon).count).toBe(1);
  });
  it("visibleStreak hides stale streaks", () => {
    expect(visibleStreak({ day: "2026-12-29", count: 5 }, noon)).toBe(5);
    expect(visibleStreak({ day: "2026-12-27", count: 5 }, noon)).toBe(0);
  });
  it("wrong answer adds to mistakes; two correct answers clear it", () => {
    let r = updateMistakes({}, 7, false);
    expect(r.streaks).toEqual({ 7: 0 });
    r = updateMistakes(r.streaks, 7, true);
    expect(r.streaks).toEqual({ 7: 1 });
    r = updateMistakes(r.streaks, 7, true);
    expect(r.streaks).toEqual({});
  });
  it("correct answer for a word not in the list changes nothing", () => {
    expect(updateMistakes({ 1: 0 }, 2, true)).toEqual({ streaks: { 1: 0 }, note: "" });
  });
  it("cleanMistakes drops garbage", () => {
    expect(cleanMistakes({ 1: 1, x: 2, 3: "a" })).toEqual({ 1: 1 });
    expect(cleanMistakes(null)).toEqual({});
  });
});
