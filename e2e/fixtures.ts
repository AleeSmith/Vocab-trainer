// Ortaq hissə: bütün /api sorğuları saxta cavab alır, səhifə xətası testi yıxır
import { expect, test as base, type Page, type Request } from "@playwright/test";
import words from "../src/app/data/words.json";

export { expect, words };

type Reply = { status?: number; json: unknown };
type Handler = (request: Request) => Reply;

export const test = base.extend<{ api: Record<string, Handler> }>({
  api: [
    async ({ page }, use) => {
      // Test öz cavabını api["/api/..."] ilə verir
      const handlers: Record<string, Handler> = {
        "/api/auth": () => ({ json: { account: null } }),
        "/api/leaderboard": () => ({ json: { rows: [], signedIn: false } }),
        "/api/progress": () => ({ status: 401, json: { error: "login" } }),
      };
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("**/api/**", (route) => {
        const handler = handlers[new URL(route.request().url()).pathname];
        return route.fulfill(handler ? handler(route.request()) : { json: [] });
      });
      await use(handlers);
      expect(errors, "səhifədə JavaScript xətası").toEqual([]);
    },
    { auto: true },
  ],
});

// Daxil olmuş istifadəçi: giriş ekranı keçilir
export const account = { name: "Sınaq", isAdmin: false, isTeacher: false };
export const signIn = (api: Record<string, Handler>) => {
  api["/api/auth"] = () => ({ json: { account } });
};

export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
