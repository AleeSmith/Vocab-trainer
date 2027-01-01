import { signIn, expect, test } from "./fixtures";

test("test həll edilir; 10 cavabdan sonra çıxanda rəy kartı görünür", async ({ page, api }) => {
  signIn(api);
  await page.goto("/");
  await page.locator(".hero > button").click();
  await expect(page.getByRole("button", { name: "✕ Çıx" })).toBeVisible();
  // Test gedərkən rəy düyməsi olmur
  await expect(page.getByRole("button", { name: "💬 Rəy bildir" })).toHaveCount(0);
  for (let i = 0; i < 10; i++) await page.locator(".ans button").first().click();
  await page.getByRole("button", { name: "✕ Çıx" }).click();
  await expect(page.getByRole("region", { name: "Məşq haqqında sual" })).toBeVisible();
});

test("müəllim dəstəsində sayğac dəstənin söz sayı ilə gedir", async ({ page, api }) => {
  signIn(api);
  const json = ["river", "stone", "cloud", "leaf", "sand"].map((en, i) => ({ id: 1_000_001 + i, deck: "★ test", en, az: `söz ${i}` }));
  await page.route("**/api/words", (route) => route.fulfill({ json }));
  await page.goto("/");
  await page.getByRole("button", { name: "test", exact: true }).click();
  await expect(page.locator(".hero")).toContainText("Dəstədə 5 söz");
  await page.locator(".hero > button").click();
  await expect(page.getByTitle("Dəstədəki sözlər")).toHaveText("0 / 5");
  for (let i = 0; i < 5; i++) {
    await expect(page.getByTitle("Dəstədəki sözlər")).toHaveText(`${i} / 5`);
    await page.locator(".ans button").first().click();
  }
  await expect(page.getByRole("heading", { name: "5 söz tamamlandı 🎉" })).toBeVisible();
  await page.getByRole("button", { name: "Yenidən" }).click();
  await expect(page.getByTitle("Dəstədəki sözlər")).toHaveText("0 / 5");
});
