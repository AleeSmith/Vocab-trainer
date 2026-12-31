import { asGuest, expect, test } from "./fixtures";

test("test həll edilir; 10 cavabdan sonra çıxanda rəy kartı görünür", async ({ page }) => {
  await asGuest(page);
  await page.goto("/");
  await page.locator(".hero > button").click();
  await expect(page.getByRole("button", { name: "✕ Çıx" })).toBeVisible();
  // Test gedərkən rəy düyməsi olmur
  await expect(page.getByRole("button", { name: "💬 Rəy bildir" })).toHaveCount(0);
  for (let i = 0; i < 10; i++) await page.locator(".ans button").first().click();
  await page.getByRole("button", { name: "✕ Çıx" }).click();
  await expect(page.getByRole("region", { name: "Məşq haqqında sual" })).toBeVisible();
});
