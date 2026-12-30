import { defineConfig, devices } from "@playwright/test";

const port = 3210;
const chrome = { ...devices["Desktop Chrome"], channel: "chrome" };

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 3,
  use: { baseURL: `http://127.0.0.1:${port}`, locale: "fr-FR", timezoneId: "Europe/Paris" },
  projects: [
    { name: "ordinateur", use: { ...chrome, viewport: { width: 1280, height: 850 } } },
    { name: "telephone", use: { ...chrome, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  // Teste la version construite : lancer « npm run build » avant.
  webServer: { command: `npx next start -H 127.0.0.1 -p ${port}`, port, reuseExistingServer: false },
});
