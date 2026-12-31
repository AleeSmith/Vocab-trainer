import { expect, overflow, test, words } from "./fixtures";

test("Təkrar: düzgün cavabdan sonra qiymət düymələri çıxır və kart yadda qalır", async ({ page }) => {
  const learned = words.slice(0, 3);
  await page.addInitScript(
    (ids) => localStorage.setItem("vocab_learned_ids", JSON.stringify(ids)),
    learned.map((word) => word.id),
  );
  await page.goto("/review");
  await page.getByRole("button", { name: /Hamısını təkrar et/ }).click();
  const prompt = (await page.locator("p[lang=en]").innerText()).trim();
  const word = learned.find((w) => w.en === prompt)!;
  await page.getByRole("button", { name: word.az, exact: true }).click();

  const ratings = page.getByRole("group", { name: /asan xatırladınız/ });
  await expect(ratings.getByRole("button")).toHaveText([/Çətin/, /Yaxşı/, /Asan/]);
  await ratings.getByRole("button", { name: /^Asan/ }).click();

  const card = await page.evaluate((id) => JSON.parse(localStorage.getItem("vocab_leitner")!)[id], word.id);
  expect(card.box).toBeGreaterThan(1);
});

test("Təkrar cədvəli: qrup açılır və dəstədən sessiya başlayır", async ({ page }) => {
  await page.goto("/review");
  await expect(page.getByRole("row", { name: /Fellər/ }).getByRole("cell")).toHaveText(["20", "0", "0"]);
  await page.getByRole("button", { name: "Fellər: dəstələri göstər" }).click();
  await page.getByRole("button", { name: "51-100", exact: true }).click();
  await expect(page.getByText("Qalıb: 20")).toBeVisible();
  const prompt = (await page.locator("p[lang=en]").innerText()).trim();
  expect(words.some((w) => w.deck === "Verbs 51-100" && w.en === prompt)).toBe(true);
  await page.getByRole("button", { name: "← Cədvəl" }).click();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

