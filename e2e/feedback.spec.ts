import { asGuest, expect, test } from "./fixtures";

test("rəy göndərilir; xəta olanda yazılan mətn itmir", async ({ page, api }) => {
  let fail = true;
  api["/api/feedback"] = () => (fail ? { status: 502, json: { error: "failed" } } : { json: { id: "1" } });
  await asGuest(page);
  await page.goto("/");
  await page.getByRole("button", { name: "💬 Rəy bildir" }).click();
  const dialog = page.getByRole("dialog", { name: "Rəy bildir" });
  await dialog.locator("textarea").fill("Səs işləmir");
  await dialog.getByRole("button", { name: "Göndər" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.locator("textarea")).toHaveValue("Səs işləmir");

  fail = false;
  await dialog.getByRole("button", { name: "Göndər" }).click();
  await expect(dialog.getByText("Təşəkkür edirik! Rəyiniz bizə çatdı.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
