import { expect, overflow, test } from "./fixtures";

test("planlar giriş ekranından açılır, tələbə və müəllim qiymətləri ayrıdır", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Planlar və qiymətlər" }).click();
  await expect(page.getByRole("note")).toContainText("pulsuzdur");
  await expect(page.getByRole("region", { name: "Plus" })).toContainText("3.99 ₼");
  await expect(page.getByRole("region", { name: "Plus" }).locator("s")).toContainText("4.99 ₼");
  await page.getByRole("button", { name: /İllik/ }).click();
  await expect(page.getByRole("region", { name: "Plus" })).toContainText("39.90 ₼");
  await page.getByRole("button", { name: "Aylıq" }).click();
  await page.getByRole("button", { name: "Müəllim", exact: true }).click();
  await expect(page.getByRole("region", { name: "Müəllim Limitsiz" })).toContainText("9.99 ₼");
  await expect(page.getByRole("region", { name: "Müəllim Limitsiz" }).locator("s")).toContainText("14.99 ₼");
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

test("müəllim statusu istəyi admin üçün nişanla göndərilir", async ({ page, api }) => {
  api["/api/auth"] = () => ({ json: { account: { name: "Sınaq", isAdmin: false, isTeacher: false } } });
  let sent = "";
  api["/api/feedback"] = (request) => {
    sent = request.postDataJSON().message;
    return { json: { id: "1" } };
  };
  await page.goto("/plans");
  await page.getByRole("button", { name: "Müəllim", exact: true }).click();
  await page.getByRole("button", { name: "Müəllim olmaq istəyirəm" }).click();
  const dialog = page.getByRole("dialog", { name: "Müəllim olmaq istəyirəm" });
  await dialog.locator("textarea").fill("Bakıda, 12 tələbə");
  await dialog.getByRole("button", { name: "Göndər" }).click();
  await expect(dialog.getByText("Müraciətiniz göndərildi")).toBeVisible();
  expect(sent).toBe("Müəllim müraciəti: Bakıda, 12 tələbə");
});

test("Öyrən-dəki cavab gündəlik saya düşür", async ({ page, api }) => {
  api["/api/auth"] = () => ({ json: { account: { name: "Sınaq", isAdmin: false, isTeacher: false } } });
  await page.goto("/learn");
  await page.locator("section .grid button").first().click();
  await page.goto("/");
  await expect(page.getByText("Bu gün: 1 / 50 söz")).toBeVisible();
});
