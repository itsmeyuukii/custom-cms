import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "html",
  // In CI a missing baseline must fail, not be written: with a retry, the
  // first attempt would write it and the second would pass against it.
  // Baselines come from the CI e2e job's "visual-baselines" artifact (see
  // docs/E2E_TESTING_PLAN.md §4), never from a Windows machine.
  updateSnapshots: process.env.CI ? "none" : "missing",
  // Every worker drives the one `next start` server at once. Measured
  // 2026-12-05 on a 22-core machine (11 workers): a sign-in took 3-4.7s
  // and a create-then-redirect 5-6s, against expect's 5s default, so
  // waits after a form submission failed at random. The CI retry runs
  // traced, which is slower still.
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://localhost:4001",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: "visual/**",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Screenshots only cover seeded data, so this project must run on a
      // freshly seeded database before the functional specs write to it.
      // CI runs it as its own step first; see .github/workflows/ci.yml.
      name: "visual",
      testDir: "./e2e/visual",
      use: {
        ...devices["Desktop Chrome"],
        locale: "en-US",
        timezoneId: "UTC",
      },
    },
  ],
  webServer: {
    command: "npm run start",
    url: "http://localhost:4001",
    reuseExistingServer: !process.env.CI,
    // Auth.js only auto-trusts the host on Vercel; a plain `next start`
    // on localhost otherwise 500s every /api/auth/* request (UntrustedHost).
    // CMS_E2E_SITE registers a second site, `e2e-site`, for e2e/sites.spec.ts
    // (src/sites/registry.ts, docs/MULTI_SITE_PLAN.md phase 2).
    env: { AUTH_TRUST_HOST: "true", CMS_E2E_SITE: "1" },
  },
});
