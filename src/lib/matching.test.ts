import { describe, expect, it } from "vitest";
import { isMatch, makeRound } from "./matching";

const words = [
  { id: 1, en: "cat", az: "pişik" }, { id: 2, en: "dog", az: "it" }, { id: 3, en: "Dog", az: "köpək" },
  { id: 4, en: "bird", az: "quş" }, { id: 5, en: "fish", az: "balıq" }, { id: 6, en: "cow", az: "inək" },
  { id: 7, en: "horse", az: "at" }, { id: 8, en: "sheep", az: "qoyun" },
];

describe("matching", () => {
  it("builds a round of unique pairs with shuffled sides", () => {
    const r = makeRound(words, 6);
    expect(r.pairs).toHaveLength(6);
    expect(new Set(r.pairs.map((p) => p.en.toLowerCase())).size).toBe(6);
    expect(r.left.map((t) => t.id).sort()).toEqual(r.right.map((t) => t.id).sort());
  });
  it("returns fewer pairs when words are scarce", () => {
    expect(makeRound(words.slice(0, 2), 6).pairs).toHaveLength(2);
    expect(makeRound([], 6).pairs).toHaveLength(0);
  });
  it("isMatch compares ids", () => {
    expect(isMatch({ id: 1, text: "a" }, { id: 1, text: "b" })).toBe(true);
    expect(isMatch({ id: 1, text: "a" }, { id: 2, text: "b" })).toBe(false);
  });
});
