import { expect, overflow, test } from "./fixtures";

test("planlar giriş ekranından açılır, tələbə və müəllim qiymətləri ayrıdır", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Planlar və qiymətlər" }).click();
  await expect(page.getByRole("note")).toContainText("pulsuzdur");
  await expect(page.getByRole("region", { name: "Plus" })).toContainText("4.99 ₼");
  await page.getByRole("button", { name: /İllik/ }).click();
  await expect(page.getByRole("region", { name: "Plus" })).toContainText("49.90 ₼");
  await page.getByRole("button", { name: "Aylıq" }).click();
  await page.getByRole("button", { name: "Müəllim", exact: true }).click();
  await expect(page.getByRole("region", { name: "Müəllim Limitsiz" })).toContainText("14.99 ₼");
  await expect(page.getByRole("region", { name: "Müəllim 5" })).toContainText("5 tələbəyə qədər");
  // Kurs mərkəzinə qiymət yazılmır, əlaqə forması açılır
  const enterprise = page.getByRole("region", { name: "Enterprise" });
  await expect(enterprise).not.toContainText("₼");
  await enterprise.getByRole("button", { name: "Əlaqə saxla" }).click();
  await expect(page.getByRole("dialog", { name: "Əlaqə saxla" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Plus" })).toHaveCount(0);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
