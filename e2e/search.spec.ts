import { signIn, expect, overflow, test, words } from "./fixtures";

test("söz axtarışı tərcüməni göstərir", async ({ page, api }) => {
  signIn(api);
  await page.goto("/search");
  await page.getByRole("searchbox", { name: "Söz axtar" }).fill(words[0].en);
  await expect(page.getByRole("region", { name: "Seçilmiş söz" })).toContainText(words[0].az);
  // Uzun tərcüməli siyahı telefonda daşmamalıdır
  await page.getByRole("searchbox", { name: "Söz axtar" }).fill("be");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
