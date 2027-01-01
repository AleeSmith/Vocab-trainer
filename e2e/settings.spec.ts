import { expect, overflow, signIn, test } from "./fixtures";

const info = { name: "Sınaq İstifadəçi", email: "sinaq@example.com", created: "2026-09-12T10:00:00Z", isAdmin: false, isTeacher: false };

test("tənzimləmələr: ad dəyişir, hesabdan çıxış ana səhifədə giriş ekranını açır", async ({ page, api }) => {
  signIn(api);
  const sent: string[] = [];
  api["/api/account"] = (request) =>
    request.method() === "GET" ? { json: info } : { json: { name: "Yeni Ad" } };
  await page.goto("/settings");
  await expect(page.getByText("sinaq@example.com")).toBeVisible();
  await page.getByRole("button", { name: "Dəyiş", exact: true }).click();
  await page.getByRole("textbox", { name: "Ad və soyad" }).fill("Yeni Ad");
  await page.getByRole("button", { name: "Yadda saxla" }).click();
  await expect(page.getByRole("status")).toContainText("Ad dəyişdirildi");
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  api["/api/auth"] = (request) => {
    if (request.method() === "GET") return { json: { account: { name: "Yeni Ad", isAdmin: false, isTeacher: false } } };
    sent.push(request.postData() ?? "");
    return { json: { ok: true } };
  };
  await page.getByRole("button", { name: /Hesabdan çıx/ }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(JSON.parse(sent[0])).toEqual({ action: "logout", all: false });
  await expect(page.getByRole("link", { name: "Planlar və qiymətlər" })).toBeVisible();
});
