import { expect, test } from "@playwright/test";
import { loginAndWait } from "./fixtures";

test.describe("posts (collection)", () => {
  test("editor creates a post, then edits it", async ({ page }) => {
    const slug = `e2e-post-${Date.now()}`;
    const title = `E2E Post ${slug}`;

    await loginAndWait(page, "editor");

    // Create: goes through createDocument (Zod, block check, uniqueness).
    await page.goto("/admin/sites/gerardyabut/c/posts/new");
    await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
    await page.getByLabel("Slug").fill(slug);
    await page.getByLabel("Body").fill("Written by the e2e suite.");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(
      /\/admin\/sites\/gerardyabut\/c\/posts\/(?!new$)[^/]+$/,
    );
    await expect(
      page.getByRole("textbox", { name: "Title", exact: true }),
    ).toHaveValue(title);

    // Edit: published with publishDocument (docs/ADMIN_UI_PLAN.md §5),
    // then survives a reload.
    // The input already shows the typed value, so wait for the server
    // action's response itself before reloading, or the reload races it.
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`${title} (edited)`);
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith(new URL(page.url()).pathname),
    );
    await page.getByRole("button", { name: "Publish changes" }).click();
    expect((await saved).ok()).toBe(true);
    await page.reload();
    await expect(
      page.getByRole("textbox", { name: "Title", exact: true }),
    ).toHaveValue(`${title} (edited)`);

    // Listed in the admin index by title, found by searching its slug
    // (the list is paginated: docs/ADMIN_UI_PLAN.md §6).
    await page.goto(`/admin/sites/gerardyabut/c/posts?q=${slug}`);
    const row = page.getByRole("row").filter({ hasText: slug });
    await expect(row).toContainText(`${title} (edited)`);
    await expect(row).toContainText("Published");

    // A second post with the same slug is rejected with the reason, and
    // the form keeps what was typed.
    await page.goto("/admin/sites/gerardyabut/c/posts/new");
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill("Duplicate");
    await page.getByLabel("Slug").fill(slug);
    await page.getByLabel("Body").fill("Same slug as before.");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      `"slug" must be unique — "${slug}" is already in use`,
    );
    await expect(
      page.getByRole("textbox", { name: "Title", exact: true }),
    ).toHaveValue("Duplicate");
  });
});
