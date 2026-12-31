import { expect, test } from "vitest";
import suggestions from "@/app/data/suggestions.json";
import { baseWords } from "./practice";

test("hazır siyahıda təkrar, boş və ya bazada olan söz yoxdur", () => {
  const rows = Object.values(suggestions).flat();
  const keys = rows.map(([en]) => en.trim().toLowerCase());
  const base = new Set(baseWords.map((w) => w.en.trim().toLowerCase()));
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys.filter((k) => base.has(k))).toEqual([]);
  expect(rows.every((r) => r.length === 2 && r.every((x) => x.trim()))).toBe(true);
});
