import { expect, test } from "./fixtures";

test("yeni istifadəçi qonaq kimi davam edə bilir", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Qonaq kimi davam et/ }).click();
  await page.getByLabel("Ad və ya ləqəb").fill("Sınaq");
  await page.getByRole("button", { name: "Davam et", exact: true }).click();
  await expect(page.locator(".hero > button")).toBeVisible();
});

test("yanlış paroldan sonra xəta görünür, düzgün parolla giriş olur", async ({ page, api }) => {
  api["/api/auth"] = (request) => {
    if (request.method() !== "POST") return { json: { account: null } };
    return request.postDataJSON().password === "duzgun-parol"
      ? { json: { account: { name: "Sınaq", isAdmin: false, isTeacher: false }, claimed: 0 } }
      : { status: 400, json: { error: "E-poçt və ya parol yanlışdır" } };
  };
  await page.goto("/");
  await page.getByRole("button", { name: "Hesabım var, daxil ol" }).click();
  await page.getByLabel("E-poçt").fill("sinaq@example.com");
  await page.getByLabel("Parol").fill("yanlis-parol");
  await page.getByRole("button", { name: "Daxil ol", exact: true }).click();
  await expect(page.getByText("E-poçt və ya parol yanlışdır")).toBeVisible();
  await page.getByLabel("Parol").fill("duzgun-parol");
  await page.getByRole("button", { name: "Daxil ol", exact: true }).click();
  await expect(page.locator(".hero > button")).toBeVisible();
});
