import { expect, overflow, test } from "./fixtures";

test("planlar giriş ekranından açılır, tələbə və müəllim qiymətləri ayrıdır", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Planlar və qiymətlər" }).click();
  await expect(page.getByRole("note")).toContainText("pulsuzdur");
  await expect(page.getByRole("region", { name: "Plus" })).toContainText("4.99 ₼");
  await page.getByRole("button", { name: "Müəllim", exact: true }).click();
  await expect(page.getByRole("region", { name: "Müəllim Pro" })).toContainText("14.99 ₼");
  await expect(page.getByRole("region", { name: "Plus" })).toHaveCount(0);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
