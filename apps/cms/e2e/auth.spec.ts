import { expect, test } from "@playwright/test";
import { login, loginAndWait, logout } from "./fixtures";

test.describe("auth", () => {
  test("logged-out visitors are redirected from /admin/* to /login", async ({
    page,
  }) => {
    for (const path of [
      "/admin",
      "/admin/sites/my-portfolio/pages",
      "/admin/media",
    ]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test("wrong password shows an error and stays on /login", async ({
    page,
  }) => {
    await login(page, "admin", "definitely-not-the-password");
    await expect(page.getByText("Invalid email or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("admin can log in and sees their role on the dashboard", async ({
    page,
  }) => {
    await loginAndWait(page, "admin");
    await expect(page.getByRole("heading", { name: /Welcome/ })).toBeVisible();
    await expect(page.getByText("Roles: admin")).toBeVisible();
  });

  test("logging out ends the session", async ({ page }) => {
    await loginAndWait(page, "editor");
    await logout(page);

    await page.goto("/admin/sites/my-portfolio/pages");
    await expect(page).toHaveURL(/\/login$/);
  });

  // The cause of the old logout flake (PROJECT_PLAN §4): a request in
  // flight during sign-out can set the session cookie again afterwards.
  // Putting the pre-logout cookie back reproduces that every time; the
  // session it carries must be dead on the server, not just in the
  // browser.
  test("a session cookie from before logout no longer works", async ({
    page,
    context,
  }) => {
    await loginAndWait(page, "editor");
    const before = await context.cookies();
    expect(before.some((cookie) => /session-token/.test(cookie.name))).toBe(
      true,
    );

    await logout(page);
    await context.addCookies(before);

    await page.goto("/admin/sites/my-portfolio/pages");
    await expect(page).toHaveURL(/\/login$/);
  });
});
