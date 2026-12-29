import { describe, expect, it } from "vitest";
import { addDays, boxCounts, dueIds, parseDeck, review, seed } from "./leitner";

describe("leitner", () => {
  it("correct answer moves up a box and schedules later", () => {
    expect(review({ box: 1, due: "2026-12-30" }, true, "2026-12-30")).toEqual({ box: 2, due: "2027-01-01" });
  });
  it("box is capped at 5 and wrong answer resets to box 1, due today", () => {
    expect(review({ box: 5, due: "x" }, true, "2026-12-30").box).toBe(5);
    expect(review({ box: 4, due: "x" }, false, "2026-12-30")).toEqual({ box: 1, due: "2026-12-30" });
  });
  it("seed adds only missing learned words", () => {
    const d = seed({ 1: { box: 3, due: "2027-01-05" } }, [1, 2], "2026-12-30");
    expect(d[1].box).toBe(3);
    expect(d[2]).toEqual({ box: 1, due: "2026-12-30" });
  });
  it("dueIds filters by date and sorts by box", () => {
    const d = { 1: { box: 3, due: "2026-12-01" }, 2: { box: 1, due: "2026-12-30" }, 3: { box: 1, due: "2027-01-02" } };
    expect(dueIds(d, "2026-12-30")).toEqual([2, 1]);
  });
  it("addDays crosses month and year", () => expect(addDays("2026-12-30", 3)).toBe("2027-01-02"));
  it("boxCounts", () => expect(boxCounts({ 1: { box: 1, due: "a" }, 2: { box: 3, due: "a" } })).toEqual([1, 0, 1, 0, 0]));
  it("parseDeck ignores garbage", () => {
    expect(parseDeck("not json")).toEqual({});
    expect(parseDeck(JSON.stringify({ 1: { box: 9, due: "2026-01-01" }, 2: { box: 2, due: "2026-01-01" }, 3: { box: 2, due: "bad" } }))).toEqual({ 2: { box: 2, due: "2026-01-01" } });
  });
});
