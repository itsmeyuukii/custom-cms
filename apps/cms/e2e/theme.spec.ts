import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/ADMIN_UI_PLAN.md §1: the account menu's theme choice is kept in a
// cookie and applied to <html> on every page, before anything renders.

async function chooseTheme(page: Page, name: "Light" | "Dark" | "System") {
  await page
    .getByRole("button")
    .filter({ hasText: /^[A-Z?]{1,2}$/ })
    .click();
  await page.getByRole("menuitem", { name: `${name} theme` }).click();
}

test("the theme choice persists across pages and reloads", async ({ page }) => {
  await loginAndWait(page, "viewer");
  const html = page.locator("html");

  await chooseTheme(page, "Dark");
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.goto("/admin/media");
  await expect(html).toHaveClass(/\bdark\b/);

  await chooseTheme(page, "Light");
  await expect(html).toHaveClass(/\blight\b/);
  await expect(html).not.toHaveClass(/\bdark\b/);

  // System: no class, so the prefers-color-scheme media query decides.
  await chooseTheme(page, "System");
  await expect(html).not.toHaveClass(/\b(light|dark)\b/);
});

test("system follows the computer's setting", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  await page.goto("/login");
  const background = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(background).toBe("rgb(10, 10, 11)");
  await context.close();
});
