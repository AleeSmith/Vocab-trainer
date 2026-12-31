import { expect, overflow, signIn, test } from "./fixtures";

const river = { id: 1780, deck: "Nouns 1-50", en: "river", az: "çay" };

test("admin bazaya söz əlavə edir və silir", async ({ page, api }) => {
  let added: (typeof river)[] = [];
  let sent: unknown;
  api["/api/admin"] = () => ({
    json: {
      totals: { users: 1, answers: 0, correct: 0, active7: 0, guests: 0, guestAnswers: 0 },
      daily: [], users: [], me: "a", owner: "a", hardest: [], modes: [],
    },
  });
  api["/api/admin/words"] = (request) => {
    if (request.method() === "GET") return { json: added };
    if (request.method() === "DELETE") {
      added = [];
      return { json: { ok: true } };
    }
    sent = request.postDataJSON();
    added = [river];
    return { json: { added: 1, existing: ["thick"] } };
  };
  await page.goto("/admin");
  await expect(page.getByText("Unikal söz: 1531")).toBeVisible();
  await page.getByLabel("Yeni sözlər").fill("river - çay\nthick - qalın\nsəhvsətir");
  await page.getByRole("button", { name: "Bazaya əlavə et" }).click();
  await expect(page.getByText("1 söz əlavə edildi. Bazada artıq var: thick. 1 sətir oxunmadı")).toBeVisible();
  expect(sent).toEqual({ category: "Nouns", words: [{ en: "river", az: "çay" }, { en: "thick", az: "qalın" }] });
  await expect(page.getByLabel("Yeni sözlər")).toHaveValue("səhvsətir");
  await expect(page.getByText("#1780 · İsimlər 1-50")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "river sözünü sil" }).click();
  await expect(page.getByText("#1780")).toHaveCount(0);
});

test("əlavə edilmiş söz ana səhifədə və testdə görünür", async ({ page, api }) => {
  signIn(api);
  api["/api/words"] = () => ({ json: [river] });
  await page.goto("/");
  await page.getByRole("button", { name: /İsimlər/ }).first().click();
  await page.locator("tr", { hasText: "1-50" }).last().getByRole("button", { name: "1-50", exact: true }).click();
  await expect(page.locator(".hero h1")).toContainText("İsimlər 1-50");
  await page.locator(".hero > button").click();
  // Sayğac gündəlik hədəfdir; sual əlavə edilmiş sözdəndir (istiqamət təsadüfidir)
  await expect(page.locator("main").getByText(/^(river|çay)$/).first()).toBeVisible();
});
