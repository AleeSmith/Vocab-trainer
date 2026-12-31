import { describe, expect, it } from "vitest";
import { addAnswer, emptyDay, readDaily, roundCount, roundDone, type Daily } from "./daily";

const answer = (daily: Daily, times: number, correct = true, day = "2026-12-31") => {
  for (let i = 0; i < times; i++) daily = addAnswer(daily, day, i, correct);
  return daily;
};

describe("gündəlik 50 söz", () => {
  it("50-ci cavabda dövrə bitir", () => {
    const d = answer(emptyDay("2026-12-31"), 49);
    expect(roundDone(d)).toBe(false);
    expect(roundCount(d)).toBe(49);
    const last = addAnswer(d, "2026-12-31", 99, false);
    expect(roundDone(last)).toBe(true);
    expect(last).toMatchObject({ total: 50, right: 49, wrong: [99] });
  });

  it("növbəti dövrə doğru və səhv sayını sıfırlayır, ümumi sayı saxlayır", () => {
    const next = addAnswer(answer(emptyDay("2026-12-31"), 50, false), "2026-12-31", 7, true);
    expect(next).toMatchObject({ total: 51, right: 1, wrong: [] });
  });

  it("yeni gündə sıfırdan başlayır", () => {
    const d = answer(emptyDay("2026-12-31"), 10);
    expect(addAnswer(d, "2027-01-01", 1, true).total).toBe(1);
    expect(readDaily(JSON.stringify(d), "2027-01-01").total).toBe(0);
    expect(readDaily(JSON.stringify(d), "2026-12-31").total).toBe(10);
    expect(readDaily("xarab", "2026-12-31").total).toBe(0);
  });
});
