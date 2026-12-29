import { describe, expect, it } from "vitest";
import { EMPTY_PROGRESS, resolve, type Progress } from "./progress";

const server = (data: Partial<Progress> | null, history = { learned: [] as number[], enaz: [] as number[], azen: [] as number[] }) => ({ userId: "u1", data, history });
const local = (over: Partial<Progress>): Progress => ({ ...EMPTY_PROGRESS, ...over });

describe("progress.resolve", () => {
  it("guest copy (owner null) is merged into the account, learned words are unioned", () => {
    const r = resolve(local({ learned: [3, 1] }), null, null, server({ learned: [2] }, { learned: [5], enaz: [], azen: [] }));
    expect(r.learned).toEqual([1, 2, 3, 5]);
  });
  it("another account's local data is not taken", () => {
    const r = resolve(local({ learned: [9] }), "other", null, server({ learned: [2] }));
    expect(r.learned).toEqual([2]);
  });
  it("server data wins when there are no unsaved changes", () => {
    const r = resolve(local({ positions: { a: 5 } }), "u1", null, server({ positions: { a: 1 } }));
    expect(r.positions).toEqual({ a: 1 });
  });
  it("keeps the newer streak", () => {
    const r = resolve(local({ streak: { day: "2026-12-30", count: 4 } }), null, null, server({ streak: { day: "2026-12-29", count: 9 } }));
    expect(r.streak).toEqual({ day: "2026-12-30", count: 4 });
  });
  it("empty everything gives empty progress", () => {
    expect(resolve(EMPTY_PROGRESS, null, null, server(null))).toEqual(EMPTY_PROGRESS);
  });
});
