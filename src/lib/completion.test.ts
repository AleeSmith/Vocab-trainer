import { describe, expect, it } from "vitest";
import { completion } from "./completion";

describe("tamamlama faizi", () => {
  it("yalnız seçilmiş sözləri hər istiqamət üzrə sayır", () => {
    const ids = new Set([1, 2, 3, 4]);
    expect(completion({ enaz: [1, 2, 2, 99], azen: [3] }, ids)).toEqual({ enaz: 50, azen: 25, total: 37 });
  });

  it("boş siyahıda 0 qaytarır", () => {
    expect(completion({ enaz: [], azen: [] }, new Set())).toEqual({ enaz: 0, azen: 0, total: 0 });
  });
});
