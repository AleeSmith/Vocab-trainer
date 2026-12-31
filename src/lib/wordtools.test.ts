import { describe, expect, it } from "vitest";
import { monthCells, searchWords, shiftMonth, streaks, wordOfDay } from "./wordtools";

const words = [
  { en: "bear", az: "dözmək, ayı" },
  { en: "beautiful", az: "qəşəng, gözəl" },
  { en: "Ice", az: "buz" },
  { en: "nice", az: "xoş" },
];

describe("söz axtarışı", () => {
  it("əvvəldən uyğun gələn içində olandan qabaqdır", () => {
    expect(searchWords(words, "ic").map((w) => w.en)).toEqual(["Ice", "nice"]);
  });
  it("Azərbaycanca və ə-siz yazılışla tapır", () => {
    expect(searchWords(words, "gozel").map((w) => w.en)).toEqual(["beautiful"]);
    expect(searchWords(words, "ayı").map((w) => w.en)).toEqual(["bear"]);
  });
  it("böyük I ingilis sözündə düzgün kiçilir", () => {
    expect(searchWords(words, "ICE")[0].en).toBe("Ice");
  });
  it("ingilis sözləri Azərbaycanca uyğunluqdan qabaqdır", () => {
    const list = [{ en: "abundance", az: "bərəkət" }, { en: "bear", az: "ayı" }];
    expect(searchWords(list, "be").map((w) => w.en)).toEqual(["bear", "abundance"]);
  });
  it("boş sorğuda heç nə qaytarmır", () => {
    expect(searchWords(words, "  ")).toEqual([]);
  });
});

describe("günün sözü", () => {
  it("eyni gündə eyni, siyahının daxilindədir", () => {
    expect(wordOfDay(words, "2026-12-31")).toBe(wordOfDay(words, "2026-12-31"));
    expect(words).toContain(wordOfDay(words, "2027-01-01"));
  });
});

const days = (...answers: number[]) => answers.map((n, i) => ({ day: `2026-12-${String(i + 1).padStart(2, "0")}`, answers: n }));

describe("seriya təqvimi", () => {
  it("cari və ən uzun seriyanı sayır", () => {
    expect(streaks(days(1, 1, 1, 0, 5, 5))).toEqual({ current: 2, best: 3, active: 5 });
  });
  it("bu gün boşdursa, dünənki seriya qalır", () => {
    expect(streaks(days(0, 4, 4, 0)).current).toBe(2);
    expect(streaks(days(4, 0, 0)).current).toBe(0);
  });
  it("ayın xanaları bazar ertəsindən başlayır", () => {
    const cells = monthCells("2026-12"); // 1 dekabr çərşənbə axşamıdır
    expect(cells.slice(0, 2)).toEqual([null, "2026-12-01"]);
    expect(cells).toHaveLength(32);
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });
});
