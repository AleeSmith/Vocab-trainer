// Brauzer testləri: saytın əsas yolları telefon və kompüter ölçüsündə.
// İşə salmaq: npm run build && npm run e2e
import { defineConfig } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: process.env.CI ? "on-first-retry" : "off" },
  projects: [
    { name: "telefon", use: { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true } },
    { name: "komputer", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // Testlər real bazaya qoşulmasın: API cavabları brauzerdə saxtalaşdırılır
    env: { SUPABASE_URL: "", SUPABASE_ANON_KEY: "" },
  },
});
