import { describe, expect, it } from "vitest";
import words from "@/app/data/words.json";
import { deckLabel, relevel, splitDeck, THEMES, themeOf } from "./levels";

describe("səviyyə dəstələri", () => {
  it("əsas sözlər təkrarsızdır və dəstə adları artıq düzgün bölünüb", () => {
    expect(new Set(words.map((w) => w.en.trim().toLowerCase())).size).toBe(words.length);
    expect(relevel(words)).toEqual(words);
  });

  it("əlavə edilən sözlər səviyyənin sonuna 50-lik dəstələrlə qoşulur", () => {
    const base = Array.from({ length: 60 }, () => ({ deck: "A2 1-50" }));
    const merged = relevel([...base, { deck: "A2 1-50" }, { deck: "★ Unit 1" }]);
    expect(merged[59].deck).toBe("A2 51-100");
    expect(merged[60].deck).toBe("A2 51-100");
    expect(merged[61].deck).toBe("★ Unit 1");
  });

  it("A1 və A2 sözlərinin hamısının tanınan mövzusu var", () => {
    const a1 = words.filter((w) => w.deck.startsWith("A1 "));
    expect(a1).toHaveLength(312);
    const a2 = words.filter((w) => w.deck.startsWith("A2 "));
    expect(a2).toHaveLength(380);
    expect([...a1, ...a2].filter((w) => !THEMES.includes(themeOf(w.deck) ?? ""))).toEqual([]);
  });

  it("dəstə adı bölünür, göstərilir və mövzu sırası ilə düzülür", () => {
    expect(splitDeck("A1 Yemək və içki 2")).toEqual(["A1", "Yemək və içki 2"]);
    expect(splitDeck("Verbs 51-100")).toEqual(["Verbs", "51-100"]);
    expect(splitDeck("★ Unit 5")).toEqual(["★ Unit 5", "★ Unit 5"]);
    expect(themeOf("A2 51-100")).toBeNull();
    expect(deckLabel("A1 Yemək və içki 2")).toBe("A1 · Yemək və içki 2");
    expect(deckLabel("A2 51-100")).toBe("A2 səviyyəsi 51-100");
    const mixed = ["★ Unit 1", "A2 1-50", "A1 Heyvanlar", "A1 Yemək və içki 2", "A1 Yemək və içki 1"].map((deck) => ({ deck }));
    expect(relevel(mixed).map((w) => w.deck)).toEqual(["A1 Yemək və içki 1", "A1 Yemək və içki 2", "A1 Heyvanlar", "A2 1-50", "★ Unit 1"]);
  });
});
