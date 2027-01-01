import { expect, overflow, signIn, test, words } from "./fixtures";

test("ana səhifədə dəstə cədvəli: seçim, rəqəmdən Təkrar sessiyası", async ({ page, api }) => {
  signIn(api);
  await page.goto("/");
  await expect(page.getByRole("row", { name: /B1 səviyyəsi/ }).getByRole("cell").last()).toHaveText("0");
  await page.getByRole("button", { name: /B1 səviyyəsi/ }).click();
  await page.getByRole("button", { name: "51-100", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("B1 səviyyəsi 51-100");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: "B1 səviyyəsi 51-100: Yeni 20, təkrar et" }).click();
  await expect(page.getByText("Qalıb: 20")).toBeVisible();
});

test("telefonda cədvəl Başla düyməsinin altındadır, qeydiyyat düyməsi ilk ekrandadır", async ({ page, api }, info) => {
  test.skip(info.project.name !== "telefon");
  await page.goto("/");
  const signup = await page.getByRole("button", { name: "Qeydiyyatdan keç" }).boundingBox();
  expect(signup!.y + signup!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  signIn(api);
  await page.reload();
  const decks = await page.getByRole("heading", { name: "Söz dəstələri" }).boundingBox();
  const settings = await page.getByRole("heading", { name: "Test ayarları" }).boundingBox();
  expect(decks!.y).toBeLessThan(settings!.y);
});

test("rəqəm yalnız öz sütununun sözlərini açır", async ({ page, api }) => {
  signIn(api);
  const ids = words.filter((w) => w.deck === "A1 Gündəlik fellər 1").slice(0, 3).map((w) => w.id);
  await page.addInitScript(([a, b, c]) => {
    const today = new Date().toLocaleDateString("en-CA");
    const card = { box: 2, due: today, s: 3, d: 5, l: "2026-12-01" };
    localStorage.setItem("vocab_leitner", JSON.stringify({ [a]: card, [b]: { ...card, f: 1 }, [c]: card }));
  }, ids);
  await page.goto("/");
  await page.getByRole("link", { name: "A1 · Gündəlik fellər: Vaxtı çatıb 2, təkrar et" }).click();
  await expect(page.getByText("Qalıb: 2", { exact: true })).toBeVisible();
});

test("cədvəldə hazır və müəllim dəstələri ayrı kateqoriyadır", async ({ page, api }) => {
  signIn(api);
  await page.route("**/api/words", (route) => route.fulfill({ json: [{ id: 1_000_001, deck: "★ Unit 5", en: "river", az: "çay" }] }));
  await page.goto("/");
  await expect(page.getByRole("columnheader", { name: "Hazır dəstələr" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Müəllim dəstələri" })).toBeVisible();
  await page.getByRole("button", { name: "Unit 5", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unit 5", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("admində hazır dəstələr bağlıdır, öz boş dəstəsi görünür", async ({ page, api }) => {
  api["/api/auth"] = () => ({ json: { account: { name: "Sınaq", isAdmin: true, isTeacher: true } } });
  api["/api/teacher"] = () => ({ json: [{ id: "d1", name: "test", groups: [], words: [] }] });
  await page.goto("/");
  await expect(page.getByText("test 0 söz")).toBeVisible();
  await expect(page.getByRole("row", { name: /A1 səviyyəsi/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Hazır dəstələr" }).click();
  await expect(page.getByRole("row", { name: /A1 səviyyəsi/ }).first()).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("böyük mövzu hissələrə açılır və hissə test üçün seçilir", async ({ page, api }) => {
  signIn(api);
  await page.goto("/");
  await page.getByRole("button", { name: /^Gündəlik fellər/ }).click();
  await page.getByRole("button", { name: "Gündəlik fellər 2", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A1 · Gündəlik fellər 2");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
