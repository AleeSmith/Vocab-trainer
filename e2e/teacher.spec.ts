import { expect, overflow, test, words } from "./fixtures";

// Seçim siyahısı ilk dəstədən açılır
const [first, second] = words.filter((w) => w.deck === words[0].deck);
const named = (en: string) => new RegExp(`^${en}\\b`);

test("müəllim bazadan söz seçib dəstəyə əlavə edir", async ({ page, api }) => {
  const stats = { groups: [], group: null, code: null, available: [], hardest: [], students: [] };
  const sent: { en: string; az: string }[] = [];
  api["/api/auth"] = () => ({ json: { account: { name: "Sınaq", isAdmin: false, isTeacher: true } } });
  api["/api/tests"] = () => ({ json: [] });
  api["/api/teacher"] = (request) => {
    if (request.method() === "POST") {
      sent.push(...request.postDataJSON().words);
      return { json: { id: sent.length } };
    }
    const decks = [{ id: "d1", name: "Unit 5", groups: [], words: [{ id: first.id, en: first.en, az: first.az }] }];
    return { json: request.url().includes("decks") ? decks : stats };
  };
  await page.goto("/teacher");
  await expect(page.getByRole("checkbox", { name: named(first.en) }).first()).toBeDisabled();
  await page.getByRole("checkbox", { name: named(second.en) }).first().check();
  await page.getByLabel("Bazada söz axtar").fill("water");
  await page.getByRole("checkbox", { name: /^water/ }).first().check();
  await page.getByRole("button", { name: "«Unit 5» dəstəsinə 2 söz əlavə et" }).click();
  await expect(page.getByText("2 söz əlavə edildi.")).toBeVisible();
  expect(sent.map((w) => w.en)).toEqual([second.en, "water"]);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
