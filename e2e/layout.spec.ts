import { signIn, expect, overflow, test } from "./fixtures";

for (const path of ["/", "/review", "/cards", "/learn", "/search", "/plans", "/tests", "/live"]) {
  test(`${path} səhifəsi ekrandan daşmır`, async ({ page, api }) => {
    signIn(api);
    await page.goto(path);
    await expect(page.getByRole("button", { name: "💬 Rəy bildir" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
