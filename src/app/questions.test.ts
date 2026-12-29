import { describe, expect, it } from "vitest";
import wordsData from "@/app/data/words.json";
import { buildOptions, isCorrect, pickKind, type Word } from "./questions";

const all = wordsData as Word[];
const w = (en: string) => all.find((x) => x.en === en)!;

describe("buildOptions", () => {
  it("gives 4 unique options including the right answer", () => {
    const word = all[10];
    const o = buildOptions(word, all, "en2az");
    expect(o).toHaveLength(4);
    expect(new Set(o).size).toBe(4);
    expect(o).toContain(word.az);
  });
  it("az2en options are English", () => {
    const word = all[10];
    expect(buildOptions(word, all, "az2en")).toContain(word.en);
  });
  it("write kinds have no options", () => {
    expect(buildOptions(all[0], all, "write")).toEqual([]);
  });
});

describe("isCorrect", () => {
  const word = all[0];
  it("multiple choice needs the exact string", () => {
    expect(isCorrect("en2az", word, word.az, all)).toBe(true);
    expect(isCorrect("en2az", word, word.az + "x", all)).toBe(false);
    expect(isCorrect("az2en", word, word.en, all)).toBe(true);
  });
  it("written English ignores case, spaces and a leading 'to '", () => {
    const verb = all.find((x) => /^to /.test(x.en)) ?? word;
    expect(isCorrect("write", word, `  ${word.en.toUpperCase()} `, all)).toBe(true);
    expect(isCorrect("write", verb, verb.en.replace(/^to /, ""), all)).toBe(true);
    expect(isCorrect("write", word, "", all)).toBe(false);
  });
  it("written Azerbaijani accepts one of several meanings", () => {
    const multi = all.find((x) => x.az.includes(";"))!;
    const one = multi.az.split(";")[0].trim();
    expect(isCorrect("writeaz", multi, one, all)).toBe(true);
    expect(isCorrect("writeaz", multi, "", all)).toBe(false);
  });
  it("sanity: sample word exists", () => expect(w(all[0].en)).toBeDefined());
});

describe("pickKind", () => {
  it("respects direction in translate format", () => {
    expect(pickKind(all[0], null, "translate", "enaz")).toBe("en2az");
    expect(pickKind(all[0], null, "translate", "azen")).toBe("az2en");
    expect(pickKind(all[0], null, "write", "enaz")).toBe("writeaz");
    expect(pickKind(all[0], null, "write", "azen")).toBe("write");
  });
});
