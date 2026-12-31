import { expect, test, words } from "./fixtures";

test("Təkrar: düzgün cavabdan sonra qiymət düymələri çıxır və kart yadda qalır", async ({ page }) => {
  const learned = words.slice(0, 3);
  await page.addInitScript(
    (ids) => localStorage.setItem("vocab_learned_ids", JSON.stringify(ids)),
    learned.map((word) => word.id),
  );
  await page.goto("/review");
  const prompt = (await page.locator("p[lang=en]").innerText()).trim();
  const word = learned.find((w) => w.en === prompt)!;
  await page.getByRole("button", { name: word.az, exact: true }).click();

  const ratings = page.getByRole("group", { name: /asan xatırladınız/ });
  await expect(ratings.getByRole("button")).toHaveText([/Çətin/, /Yaxşı/, /Asan/]);
  await ratings.getByRole("button", { name: /^Asan/ }).click();

  const card = await page.evaluate((id) => JSON.parse(localStorage.getItem("vocab_leitner")!)[id], word.id);
  expect(card.box).toBeGreaterThan(1);
});
