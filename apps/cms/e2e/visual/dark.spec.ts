import { test } from "@playwright/test";
import { loginAndWait } from "../fixtures";
import { expectPageScreenshot, skipUnlessLinux } from "./helpers";

// docs/ADMIN_UI_PLAN.md §1: the same screens in dark mode, via the
// system setting (no cookie), which is what a first visit sees.

skipUnlessLinux();
test.use({ colorScheme: "dark" });

test.describe("visual: dark mode", () => {
  test("login", async ({ page }) => {
    await page.goto("/login");
    await expectPageScreenshot(page, "dark-login.png");
  });

  test("admin dashboard", async ({ page }) => {
    await loginAndWait(page, "admin");
    await expectPageScreenshot(page, "dark-dashboard.png");
  });

  test("new post form", async ({ page }) => {
    await loginAndWait(page, "admin");
    await page.goto("/admin/sites/gerardyabut/c/posts/new");
    await expectPageScreenshot(page, "dark-post-new.png");
  });
});
