import { defineConfig, devices } from "@playwright/test";

// The portfolio rendered from the CMS (docs/BLOCK_LIBRARIES_PLAN.md §6).
// Needs the CMS's database to hold the imported portfolio content
// (apps/cms/prisma/import-portfolio.ts); CI runs the import first.

const CMS_URL = "http://localhost:4001";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "html",
  use: {
    baseURL: "http://localhost:4002",
    trace: "on-first-retry",
    ...devices["Desktop Chrome"],
  },
  // Started in order: the portfolio's build fetches from the CMS.
  webServer: [
    {
      // The CMS's production build (CI builds it in the e2e job).
      command: "npm run start",
      cwd: "../cms",
      url: `${CMS_URL}/api/v1/sites/gerardyabut`,
      reuseExistingServer: !process.env.CI,
      env: { AUTH_TRUST_HOST: "true" },
    },
    {
      command: "npm run build && npm run start",
      url: "http://localhost:4002",
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { CMS_API_URL: CMS_URL, CMS_SITE: "gerardyabut" },
    },
  ],
});
