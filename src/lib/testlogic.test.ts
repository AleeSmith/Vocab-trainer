import { describe, expect, it } from "vitest";
import { scoreTest, testOptions, toPercent } from "./testlogic";

const words = [
  { id: 1, en: "cat", az: "pişik" },
  { id: 2, en: "dog", az: "it" },
  { id: 3, en: "bird", az: "quş" },
  { id: 4, en: "fish", az: "balıq" },
  { id: 5, en: "hound", az: "İt" },
];

describe("testOptions", () => {
  it("contains the right answer once and at most 4 options", () => {
    const o = testOptions(words, words[0]);
    expect(o).toContain("pişik");
    expect(o.length).toBeLessThanOrEqual(4);
    expect(new Set(o).size).toBe(o.length);
  });
  it("does not offer a duplicate translation as a distractor", () => {
    const o = testOptions(words, words[1]);
    expect(o.filter((x) => x.toLowerCase() === "it")).toHaveLength(1);
  });
  it("works with a tiny test", () => {
    expect(testOptions(words.slice(0, 1), words[0])).toEqual(["pişik"]);
  });
});

describe("scoreTest", () => {
  it("ignores case and spaces, counts missing as wrong", () => {
    expect(scoreTest(words.slice(0, 3), { 1: " Pişik ", 2: "qurd" })).toEqual({ score: 1, total: 3 });
  });
  it("percent", () => {
    expect(toPercent(1, 3)).toBe(33);
    expect(toPercent(0, 0)).toBe(0);
  });

  it("az sözlü testdə variantları ümumi sözlərdən 4-ə tamamlayır", () => {
    const only = { id: 1, en: "cat", az: "pişik" };
    const options = testOptions([only], only, () => 0.5, ["Pişik", "it", "quş", "at", "balıq"]);
    expect(new Set(options).size).toBe(4);
    expect(options).toContain("pişik");
    expect(options).not.toContain("Pişik");
  });
});
