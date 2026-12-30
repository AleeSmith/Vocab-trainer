import { describe, expect, it } from "vitest";
import { answerItem, type Item } from "./learn";

const q: Item[] = [{ id: 1, stage: 1 }, { id: 2, stage: 1 }, { id: 3, stage: 1 }, { id: 4, stage: 1 }];

describe("answerItem", () => {
  it("moves a correct first answer to the written stage", () => {
    expect(answerItem(q, true).at(-1)).toEqual({ id: 1, stage: 2 });
  });
  it("removes a word after the written stage", () => {
    expect(answerItem([{ id: 1, stage: 2 }], true)).toEqual([]);
  });
  it("sends a wrong answer back to stage 1 after two other words", () => {
    expect(answerItem([{ id: 1, stage: 2 }, ...q.slice(1)], false).map((i) => i.id)).toEqual([2, 3, 1, 4]);
  });
});
