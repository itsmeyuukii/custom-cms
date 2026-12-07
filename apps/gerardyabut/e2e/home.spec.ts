import { expect, test } from "@playwright/test";

// The portfolio renders entirely from the CMS (docs/BLOCK_LIBRARIES_PLAN.md
// §6): settings in the nav and footer, a page of blocks from both
// libraries, projects resolved from the projects collection. Checks the
// content apps/cms/prisma/import-portfolio.ts writes.

test("the home page renders the CMS's settings, blocks and projects", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Gerard Yabut, Software Engineer");
  const nav = page.getByRole("banner");
  await expect(nav.getByRole("link", { name: "Gerard Yabut." })).toBeVisible();

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Projects, resolved by the page API, in their picked order.
  const work = page.locator("#work");
  await expect(work.getByRole("heading", { name: "Custom CMS" })).toBeVisible();
  await expect(
    work.getByRole("link", { name: /Live/ }).first(),
  ).toHaveAttribute("href", "https://tulip.co/");

  await expect(
    page.getByRole("heading", { name: "AI-Assisted Delivery" }),
  ).toBeVisible();

  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "GitHub" }),
  ).toHaveAttribute("href", "https://github.com/itsmeyuukii");
});

test("a nav link jumps to its section's anchor", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator("#about")).toBeInViewport();
});

test("a page the CMS doesn't have is a 404", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
});

test("/home redirects to the home page's one address", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL("http://localhost:4002/");
});

// docs/SEO_PLAN.md §3: built per request from the CMS. Outside Vercel the
// site counts as production, so crawlers are let in.
test("robots.txt and sitemap.xml are served", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Disallow: /api/");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("<urlset");
});
