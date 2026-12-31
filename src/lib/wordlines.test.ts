import { expect, test } from "vitest";
import { parseLines } from "./wordlines";

test("sətirlər söz və tərcüməyə ayrılır, oxunmayan sətir qaytarılır", () => {
  expect(parseLines("river - çay\nwell-known = məşhur\n\nabc")).toEqual({
    words: [{ en: "river", az: "çay" }, { en: "well-known", az: "məşhur" }],
    bad: ["abc"],
  });
});
