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
  await expect(page.getByRole("row", { name: /B1 səviyyəsi/ }).getByRole("cell")).toHaveText(["20", "0", "0"]);
  await page.getByRole("button", { name: "B1 səviyyəsi: dəstələri göstər" }).click();
  await page.getByRole("button", { name: "51-100", exact: true }).click();
  await expect(page.getByText("Qalıb: 20")).toBeVisible();
  const prompt = (await page.locator("p[lang=en]").innerText()).trim();
  expect(words.some((w) => w.deck === "B1 51-100" && w.en === prompt)).toBe(true);
  await page.getByRole("button", { name: "← Cədvəl" }).click();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});


test("Təkrar 20-lik hissələrlə gedir, sessiyada bir «geri» düyməsi var", async ({ page }) => {
  await page.goto("/review?all=1");
  await expect(page.getByText("Qalıb: 20", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "← Proqrama qayıt" })).toHaveCount(0);
  for (let i = 0; i < 20; i++) {
    const prompt = (await page.locator("p[lang=en]").innerText()).trim();
    const options = words.filter((w) => w.en === prompt).map((w) => w.az);
    await page.getByRole("button", { name: options[0], exact: true }).click();
    await page.getByRole("group", { name: /asan xatırladınız/ }).getByRole("button", { name: /^Yaxşı/ }).click();
  }
  await expect(page.getByText("Daha 108 söz qalıb.")).toBeVisible();
  await page.getByRole("button", { name: "Növbəti 20 söz" }).click();
  await expect(page.getByText("Qalıb: 20", { exact: true })).toBeVisible();
});
