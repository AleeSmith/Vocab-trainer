import { expect, overflow, signIn, test } from "./fixtures";

const river = { id: 1780, deck: "Nouns 1-50", en: "river", az: "çay" };

test("admin bazaya söz əlavə edir və silir", async ({ page, api }) => {
  let added: (typeof river)[] = [];
  const sent: { category: string; words: { en: string; az: string }[] }[] = [];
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
    const body = request.postDataJSON();
    sent.push(body);
    if (body.category === "Nouns") added = [river];
    return { json: { added: body.words.length, existing: [] } };
  };
  await page.goto("/admin");
  await expect(page.getByText("Bazada: 1531 söz")).toBeVisible();
  const list = page.getByRole("list", { name: "Hazır sözlər" });

  // Siyahıdan seçim, tərcüməni düzəltmək və siyahıda olmayan söz
  await list.getByRole("checkbox", { name: /^river/ }).check();
  await page.getByRole("button", { name: "river tərcüməsini düzəlt", exact: true }).click();
  await page.getByLabel("river tərcüməsi", { exact: true }).fill("çay, axar su");
  await page.getByRole("button", { name: "Hazırdır" }).click();
  await page.getByLabel("Yeni söz", { exact: true }).fill("thick");
  await page.getByLabel("Yeni sözün tərcüməsi").fill("qalın");
  await page.getByRole("button", { name: "Siyahıya qoy" }).click();
  await expect(page.getByText("«thick» bazada artıq var.")).toBeVisible();
  await page.getByLabel("Yeni söz", { exact: true }).fill("lighthouse");
  await page.getByLabel("Yeni sözün tərcüməsi").fill("mayak");
  await page.getByRole("button", { name: "Siyahıya qoy" }).click();
  await page.getByRole("button", { name: /Zərflər/ }).click();
  await list.getByRole("checkbox", { name: /^always/ }).check();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "3 sözü bazaya əlavə et" }).click();
  await expect(page.getByText("3 söz əlavə edildi.")).toBeVisible();
  expect(sent).toEqual([
    { category: "Nouns", words: [{ en: "lighthouse", az: "mayak" }, { en: "river", az: "çay, axar su" }] },
    { category: "Adverbs", words: [{ en: "always", az: "həmişə" }] },
  ]);

  // Əlavə edilən söz siyahıdan çıxır, o biri bölmədə görünür və silinir
  await page.getByRole("button", { name: /İsimlər/ }).click();
  await expect(list.getByRole("checkbox", { name: /^river/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Əlavə etdiklərim (1)" }).click();
  await expect(page.getByText("#1780 · İsimlər 1-50")).toBeVisible();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "river sözünü sil" }).click();
  await expect(page.getByText("Hələ söz əlavə etməmisiniz.")).toBeVisible();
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
