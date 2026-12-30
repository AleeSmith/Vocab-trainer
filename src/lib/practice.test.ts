import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import words from "@/app/data/words.json";
import { audioName } from "./practice";

describe("word audio", () => {
  it("has a file for every base word", () => {
    const missing = words.filter((w) => !existsSync(`public/audio/${audioName(w.en)}.mp3`)).map((w) => w.en);
    expect(missing).toEqual([]);
  });
});
