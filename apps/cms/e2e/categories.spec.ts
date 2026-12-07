import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/RELATIONSHIPS_PLAN.md: categories is a collection like posts, and
// a post can point at one, picked from a select (phase 4).

async function createCategory(page: Page, name: string, slug: string) {
  await page.goto("/admin/sites/gerardyabut/c/categories/new");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Slug").fill(slug);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(
    /\/admin\/sites\/gerardyabut\/c\/categories\/(?!new$)[^/]+$/,
  );
  return page.url();
}

test.describe("categories (collection)", () => {
  test("editor picks a category for a post from the list", async ({ page }) => {
    const stamp = Date.now();
    const name = `E2E Category ${stamp}`;

    await loginAndWait(page, "editor");
    const categoryUrl = await createCategory(
      page,
      name,
      `e2e-category-${stamp}`,
    );
    const categoryId = new URL(categoryUrl).pathname.split("/").pop()!;

    await page.goto("/admin/sites/gerardyabut/c/posts/new");
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`E2E Post ${stamp}`);
    await page.getByLabel("Slug").fill(`e2e-post-category-${stamp}`);
    await page.getByLabel("Body").fill("Filed under a category.");
    // New categories are drafts, and the picker says so.
    const category = page.getByRole("combobox", { name: "Category" });
    await expect(category).toHaveValue("");
    await category.selectOption({ label: `${name} (Draft)` });
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(
      /\/admin\/sites\/gerardyabut\/c\/posts\/(?!new$)[^/]+$/,
    );

    await page.reload();
    await expect(category).toHaveValue(categoryId);
    await expect(category.locator("option:checked")).toHaveText(
      `${name} (Draft)`,
    );
  });

  test("a category a post uses can't be deleted until the post lets go", async ({
    page,
  }) => {
    // Seven form submissions and navigations: under full parallel load
    // (and on CI's traced retry) that can pass the 30s test budget.
    test.slow();
    const stamp = Date.now();
    const name = `E2E Used ${stamp}`;
    const postTitle = `E2E Uses Category ${stamp}`;

    // Admin: the seeded Editor role can't delete categories.
    await loginAndWait(page, "admin");
    const categoryUrl = await createCategory(page, name, `e2e-used-${stamp}`);

    await page.goto("/admin/sites/gerardyabut/c/posts/new");
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(postTitle);
    await page.getByLabel("Slug").fill(`e2e-uses-category-${stamp}`);
    await page.getByLabel("Body").fill("Holds on to its category.");
    await page
      .getByRole("combobox", { name: "Category" })
      .selectOption({ label: `${name} (Draft)` });
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(
      /\/admin\/sites\/gerardyabut\/c\/posts\/(?!new$)[^/]+$/,
    );
    const postUrl = page.url();

    // RELATIONSHIPS_PLAN phase 3: refused, naming the post.
    await page.goto(categoryUrl);
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      `Can't delete: used by Blog "${postTitle}". Remove those references first.`,
    );
    await page.reload();
    await expect(page.getByLabel("Name")).toHaveValue(name);

    // Once the post no longer points at it, the delete goes through.
    await page.goto(postUrl);
    await page
      .getByRole("combobox", { name: "Category" })
      .selectOption({ label: "None" });
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith(new URL(postUrl).pathname),
    );
    await page.getByRole("button", { name: "Publish changes" }).click();
    expect((await saved).ok()).toBe(true);

    await page.goto(categoryUrl);
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/admin\/sites\/gerardyabut\/c\/categories$/);
  });

  test("viewer sees Categories but can't create one", async ({ page }) => {
    await loginAndWait(page, "viewer");

    await page.goto("/admin/sites/gerardyabut/c/categories");
    await expect(
      page.getByRole("heading", { name: "Categories" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /^New / })).toHaveCount(0);
  });
});
