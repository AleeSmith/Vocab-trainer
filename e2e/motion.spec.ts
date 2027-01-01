import { expect, signIn, test } from "./fixtures";

test("cavab doğru və ya səhv rəngdə görünür, sonra növbəti suala keçilir", async ({ page, api }) => {
  signIn(api);
  let sent = 0;
  api["/api/attempt"] = () => {
    sent++;
    return { json: { ok: true } };
  };
  await page.goto("/");
  await page.locator(".hero > button").click();
  await page.locator(".ans button").first().click();
  await expect(page.locator('.ans button[data-state="good"]')).toHaveCount(1);
  await expect(page.locator(".ans button").first()).toBeDisabled();
  await expect(page.locator('.ans button[data-state="good"]')).toHaveCount(0);
  expect(sent).toBe(1);

  // Rəng görünərkən çıxılsa, verilmiş cavab itmir
  await page.locator(".ans button").first().click();
  await page.getByRole("button", { name: "✕ Çıx" }).click();
  await expect.poll(() => sent).toBe(2);
});
