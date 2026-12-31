import { asGuest, expect, overflow, test, words } from "./fixtures";

test("söz axtarışı tərcüməni göstərir", async ({ page }) => {
  await asGuest(page);
  await page.goto("/search");
  await page.getByRole("searchbox", { name: "Söz axtar" }).fill(words[0].en);
  await expect(page.getByRole("region", { name: "Seçilmiş söz" })).toContainText(words[0].az);
  // Uzun tərcüməli siyahı telefonda daşmamalıdır
  await page.getByRole("searchbox", { name: "Söz axtar" }).fill("be");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("günün sözü cümlədə yoxlanır", async ({ page }) => {
  await asGuest(page);
  await page.goto("/");
  const card = page.getByRole("region", { name: "Günün sözü" });
  await card.getByRole("button", { name: "Cümlədə yoxla" }).click();
  await card.locator(".grid button").first().click();
  await expect(card.getByRole("status")).toBeVisible();
});
