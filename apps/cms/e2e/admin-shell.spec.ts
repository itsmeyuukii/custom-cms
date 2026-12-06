import { expect, test } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/ADMIN_UI_PLAN.md §2 and §6: the grouped sidebar, breadcrumbs, the
// mobile drawer, and list search/filters kept in the URL.

const PAGES = "/admin/sites/gerardyabut/pages";

test("a list's search and status filter live in the URL", async ({ page }) => {
  await loginAndWait(page, "editor");
  await page.goto(PAGES);
  await page.getByRole("searchbox", { name: "Search" }).fill("no-such-page-x");
  await page.getByRole("combobox", { name: "Status" }).selectOption("DRAFT");
  await page.getByRole("button", { name: "Filter" }).click();

  await expect(page).toHaveURL(`${PAGES}?q=no-such-page-x&status=DRAFT`);
  await expect(page.getByText("Nothing matches these filters.")).toBeVisible();
  await page.getByRole("link", { name: "Clear" }).click();
  await expect(page).toHaveURL(PAGES);
});

test("breadcrumbs lead back up", async ({ page }) => {
  await loginAndWait(page, "editor");
  await page.goto(`${PAGES}/new`);
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs).toContainText("New Page");
  await crumbs.getByRole("link", { name: "Pages" }).click();
  await expect(page).toHaveURL(PAGES);
});

test("a collapsed sidebar group stays collapsed", async ({ page }) => {
  await loginAndWait(page, "admin");
  await page.goto(PAGES);
  const sidebar = page.getByRole("navigation", { name: "Sidebar" });
  await sidebar.getByRole("button", { name: "Admin" }).click();
  await expect(sidebar.getByRole("link", { name: "Users" })).toHaveCount(0);
  await page.goto("/admin/media");
  await expect(sidebar.getByRole("button", { name: "Admin" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(sidebar.getByRole("link", { name: "Users" })).toHaveCount(0);
});

test("on a narrow screen the sidebar is a drawer", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await loginAndWait(page, "editor");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("link", { name: "Media" })
    .click();
  await expect(page).toHaveURL("/admin/media");
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveCount(0);
});

test("the dashboard has a card per collection", async ({ page }) => {
  await loginAndWait(page, "editor");
  await expect(
    page.getByRole("link", { name: "Projects", exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Create new Posts" }).first().click();
  await expect(page).toHaveURL(/\/c\/posts\/new$/);
});
