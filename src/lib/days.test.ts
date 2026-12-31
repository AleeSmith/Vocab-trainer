import { describe, expect, it } from "vitest";
import { bumpDays, mergeDays } from "./days";

describe("gündəlik say", () => {
  it("günün sayını artırır", () => {
    expect(bumpDays({ "2026-12-31": 2 }, "2026-12-31")).toEqual({ "2026-12-31": 3 });
  });
  it("iki cihazda böyük say götürülür", () => {
    expect(mergeDays({ a: 5, b: 1 }, { a: 3, c: 2 })).toEqual({ a: 5, b: 1, c: 2 });
  });
  it("ən çox 200 gün saxlanır, köhnələr atılır", () => {
    const many = Object.fromEntries(Array.from({ length: 205 }, (_, i) => [`d${String(i).padStart(3, "0")}`, 1]));
    const kept = Object.keys(mergeDays(many));
    expect(kept).toHaveLength(200);
    expect(kept[0]).toBe("d005");
  });
});
