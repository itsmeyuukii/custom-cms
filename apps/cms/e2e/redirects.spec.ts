import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/SEO_PLAN.md §5: a live page published under a new slug leaves a
// redirect from its old address; redirects are listed, added and deleted
// on the site's Redirects page; the public endpoint answers with paths.

const api = (path: string) =>
  `/api/v1/sites/gerardyabut/redirects?path=${encodeURIComponent(path)}`;

/** Publishes the open page and waits for the save itself. */
async function publish(page: Page) {
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === new URL(page.url()).pathname,
  );
  await page.getByRole("button", { name: "Publish changes" }).click();
  expect((await saved).ok()).toBe(true);
}

test.describe("redirects", () => {
  test("renaming a live page redirects its old address", async ({ page }) => {
    const stamp = Date.now();
    const oldSlug = `e2e-old-${stamp}`;
    const newSlug = `e2e-new-${stamp}`;

    await loginAndWait(page, "editor");
    await page.goto("/admin/sites/gerardyabut/pages/new");
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`E2E ${oldSlug}`);
    await page.getByLabel("Slug").fill(oldSlug);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/pages\/(?!new$)[^/]+$/);
    await publish(page);
    // A fresh form, so the rename below can't race the publish's refresh.
    await page.reload();

    // A saved slug is locked behind Unlock (docs/ADMIN_UI_PLAN.md §4).
    await page.getByRole("button", { name: "Unlock" }).click();
    await page.getByLabel("Slug").fill(newSlug);
    await publish(page);

    const response = await page.request.get(api(`/${oldSlug}`));
    expect(await response.json()).toEqual({ data: { to: `/${newSlug}` } });

    await page.goto("/admin/sites/gerardyabut/redirects");
    const row = page.getByRole("row").filter({ hasText: `/${oldSlug}` });
    await expect(row).toContainText(`/${newSlug}`);
  });

  // docs/BLOG_PLAN.md §5: posts too, at their address on the site.
  test("renaming a live post redirects its old /blog address", async ({
    page,
  }) => {
    const stamp = Date.now();
    const oldSlug = `e2e-old-post-${stamp}`;
    const newSlug = `e2e-new-post-${stamp}`;

    await loginAndWait(page, "editor");
    await page.goto("/admin/sites/gerardyabut/c/posts/new");
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`E2E ${oldSlug}`);
    await page.getByLabel("Slug").fill(oldSlug);
    await page.getByLabel("Body").fill("Written by the e2e suite.");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/c\/posts\/(?!new$)[^/]+$/);
    await publish(page);
    // A fresh form, so the rename below can't race the publish's refresh.
    await page.reload();

    // The search preview shows the post's address on the site.
    await page.getByRole("tab", { name: "SEO" }).click();
    await expect(page.getByText(`/blog/${oldSlug}`)).toBeVisible();
    await page.getByRole("tab", { name: "Content" }).click();

    const unlock = page.getByRole("button", { name: "Unlock" });
    if (await unlock.isVisible()) await unlock.click();
    await page.getByLabel("Slug").fill(newSlug);
    await publish(page);

    const response = await page.request.get(api(`/blog/${oldSlug}`));
    expect(await response.json()).toEqual({
      data: { to: `/blog/${newSlug}` },
    });
  });

  test("editor adds and deletes a redirect by hand", async ({ page }) => {
    const from = `/e2e-hand-${Date.now()}`;
    await loginAndWait(page, "editor");
    await page.goto("/admin/sites/gerardyabut");
    await page.getByRole("link", { name: "Redirects" }).click();
    await expect(
      page.getByRole("heading", { name: "Redirects", level: 1 }),
    ).toBeVisible();

    // Off-site targets are refused.
    await page.getByRole("textbox", { name: "From", exact: true }).fill(from);
    await page
      .getByRole("textbox", { name: "To", exact: true })
      .fill("https://evil.example");
    await page.getByRole("button", { name: "Add redirect" }).click();
    await expect(page.getByText(/isn't a path on the site/)).toBeVisible();

    await page.getByRole("textbox", { name: "To", exact: true }).fill("/about");
    await page.getByRole("button", { name: "Add redirect" }).click();
    await expect(page.getByText("Redirect added.")).toBeVisible();
    expect(await (await page.request.get(api(from))).json()).toEqual({
      data: { to: "/about" },
    });

    await page
      .getByRole("button", { name: `Delete redirect from ${from}` })
      .click();
    await expect(page.getByRole("row").filter({ hasText: from })).toHaveCount(
      0,
    );
    expect((await page.request.get(api(from))).status()).toBe(404);
  });
});
