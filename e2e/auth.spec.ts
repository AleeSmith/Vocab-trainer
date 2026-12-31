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

test("qeydiyyatda müəllim seçimi serverə gedir və müraciət bildirilir", async ({ page, api }) => {
  let sent: Record<string, unknown> = {};
  api["/api/auth"] = (request) => {
    if (request.method() !== "POST") return { json: { account: null } };
    sent = request.postDataJSON();
    return { json: { confirmEmail: true, requested: true } };
  };
  await page.goto("/");
  await expect(page.getByRole("radio", { name: "Tələbə" })).toBeChecked();
  await page.getByRole("radio", { name: "Kurs mərkəzi" }).check({ force: true });
  await expect(page.getByLabel("Kurs mərkəzi haqqında")).toHaveAttribute("required", "");
  await page.getByRole("radio", { name: "Müəllim" }).check({ force: true });
  await page.getByLabel("Ad", { exact: true }).fill("Sınaq");
  await page.getByLabel("Soyad").fill("Müəllim");
  await page.getByLabel("E-poçt").fill("muellim@example.com");
  await page.getByLabel("Parol").fill("duzgun-parol");
  await page.getByRole("button", { name: "Qeydiyyatdan keç" }).click();
  await expect(page.getByText("Müraciətiniz adminə göndərildi.")).toBeVisible();
  expect(sent.role).toBe("teacher");
});
