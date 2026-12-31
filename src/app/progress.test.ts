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
  it("unsaved browser changes win over the server", () => {
    const r = resolve(local({ positions: { a: 5 } }), "u1", "{}", server({ positions: { a: 1, b: 2 } }));
    expect(r.positions).toEqual({ a: 5, b: 2 });
  });
  it("review cards follow the account and are not taken from another one", () => {
    const card = { box: 3, due: "2027-01-02" };
    const old = JSON.stringify({ learned: [], by: { enaz: [], azen: [] }, mistakes: {}, positions: {}, streak: { day: "", count: 0 } });
    expect(resolve(local({ review: { 1: card } }), "u1", old, server({ review: { 2: card } })).review).toEqual({ 1: card, 2: card });
    expect(resolve(local({ review: { 1: card } }), "other", null, server(null)).review).toEqual({});
  });
  it("keeps the newer streak", () => {
    const r = resolve(local({ streak: { day: "2026-12-30", count: 4 } }), null, null, server({ streak: { day: "2026-12-29", count: 9 } }));
    expect(r.streak).toEqual({ day: "2026-12-30", count: 4 });
  });
  it("empty everything gives empty progress", () => {
    expect(resolve(EMPTY_PROGRESS, null, null, server(null))).toEqual(EMPTY_PROGRESS);
  });
  it("day counts are merged by maximum and do not count as unsaved changes", () => {
    const saved = JSON.stringify({ learned: [], by: { enaz: [], azen: [] }, mistakes: {}, positions: { a: 1 }, streak: { day: "", count: 0 } });
    const r = resolve(local({ positions: { a: 1 }, days: { d1: 4 } }), "u1", saved, server({ positions: { a: 9 }, days: { d1: 2, d2: 7 } }));
    expect(r.days).toEqual({ d1: 4, d2: 7 });
    expect(r.positions).toEqual({ a: 9 });
  });
});
