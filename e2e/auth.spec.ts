import { expect, test } from "./fixtures";

test("qonaq girişi yoxdur; köhnə qonaq da qeydiyyat ekranını görür", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("vocab_nickname", "Köhnə qonaq"));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Qeydiyyatdan keç" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Qonaq/ })).toHaveCount(0);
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
