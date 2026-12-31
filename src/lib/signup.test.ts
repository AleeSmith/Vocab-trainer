import { describe, expect, it } from "vitest";
import { INFO_MAX, roleRequest } from "./signup";
import { MAX_TEXT, textLength } from "./feedback";

describe("qeydiyyatda rol müraciəti", () => {
  it("tələbə üçün müraciət yoxdur", () => {
    expect(roleRequest("student", "A B", "a@b.az", "")).toBeNull();
    expect(roleRequest("admin", "A B", "a@b.az", "")).toBeNull();
  });
  it("müəllim və kurs mərkəzi üçün ad və e-poçt yazılır", () => {
    expect(roleRequest("teacher", "A B", "a@b.az", " ")).toBe("Müəllim müraciəti: A B (a@b.az)");
    expect(roleRequest("center", "A B", "a@b.az", "Mərkəz, 050")).toBe("Kurs mərkəzi: A B (a@b.az) — Mərkəz, 050");
  });
  it("uzun qeyd rəy həddini keçmir", () => {
    const text = roleRequest("center", "a".repeat(40), `${"e".repeat(242)}@example.com`, "x".repeat(INFO_MAX * 3))!;
    expect(textLength(text)).toBeLessThanOrEqual(MAX_TEXT);
  });
});
