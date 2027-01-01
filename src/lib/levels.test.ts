import { describe, expect, it } from "vitest";
import words from "@/app/data/words.json";
import { relevel } from "./levels";

describe("səviyyə dəstələri", () => {
  it("əsas sözlər təkrarsızdır və dəstə adları artıq düzgün bölünüb", () => {
    expect(new Set(words.map((w) => w.en.trim().toLowerCase())).size).toBe(words.length);
    expect(relevel(words)).toEqual(words);
  });

  it("əlavə edilən sözlər səviyyənin sonuna 50-lik dəstələrlə qoşulur", () => {
    const base = Array.from({ length: 60 }, () => ({ deck: "A1 1-50" }));
    const merged = relevel([...base, { deck: "A1 1-50" }, { deck: "★ Unit 1" }]);
    expect(merged[59].deck).toBe("A1 51-100");
    expect(merged[60].deck).toBe("A1 51-100");
    expect(merged[61].deck).toBe("★ Unit 1");
  });
});
