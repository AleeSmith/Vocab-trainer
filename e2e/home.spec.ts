import { expect, overflow, signIn, test } from "./fixtures";

test("ana səhifədə dəstə cədvəli: seçim, rəqəmdən Təkrar sessiyası", async ({ page, api }) => {
  signIn(api);
  await page.goto("/");
  await expect(page.getByRole("row", { name: /Fellər/ }).getByRole("cell").last()).toHaveText("0");
  await page.getByRole("button", { name: /Fellər/ }).click();
  await page.getByRole("button", { name: "51-100", exact: true }).nth(1).click(); // 0: Sifətlər (açıqdır)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fellər 51-100");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: "Fellər 51-100: Yeni 20, təkrar et" }).click();
  await expect(page.getByText("Qalıb: 20")).toBeVisible();
});
