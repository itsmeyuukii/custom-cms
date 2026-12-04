import { expect, test } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/RELATIONSHIPS_PLAN.md phase 1: categories is a collection like
// posts, and a post can point at one. Until the picker (phase 4) the
// post's Category input takes the category's id.
test.describe("categories (collection)", () => {
  test("editor creates a category and sets it on a post", async ({ page }) => {
    const stamp = Date.now();

    await loginAndWait(page, "editor");

    await page.goto("/admin/categories/new");
    await page.getByLabel("Name").fill(`E2E Category ${stamp}`);
    await page.getByLabel("Slug").fill(`e2e-category-${stamp}`);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/admin\/categories\/(?!new$)[^/]+$/);
    const categoryId = new URL(page.url()).pathname.split("/").pop()!;

    await page.goto("/admin/posts/new");
    await page.getByLabel("Title").fill(`E2E Post ${stamp}`);
    await page.getByLabel("Slug").fill(`e2e-post-category-${stamp}`);
    await page.getByLabel("Body").fill("Filed under a category.");
    await page.getByLabel("Category").fill(categoryId);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/(?!new$)[^/]+$/);

    await page.reload();
    await expect(page.getByLabel("Category")).toHaveValue(categoryId);
  });

  test("a post pointing at a category that doesn't exist is not saved", async ({
    page,
  }) => {
    const slug = `e2e-post-missing-category-${Date.now()}`;

    await loginAndWait(page, "editor");
    await page.goto("/admin/posts/new");
    await page.getByLabel("Title").fill("Missing category");
    await page.getByLabel("Slug").fill(slug);
    await page.getByLabel("Body").fill("Points nowhere.");
    await page.getByLabel("Category").fill("no-such-category");
    await page.getByRole("button", { name: "Create" }).click();

    // RELATIONSHIPS_PLAN phase 2: checked against the database on write.
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      'category: no Category with id "no-such-category"',
    );
    await expect(page.getByLabel("Category")).toHaveValue("no-such-category");
    await expect(page).toHaveURL(/\/admin\/posts\/new$/);

    await page.goto("/admin/posts");
    await expect(page.getByRole("row").filter({ hasText: slug })).toHaveCount(
      0,
    );
  });

  test("viewer sees Categories but can't create one", async ({ page }) => {
    await loginAndWait(page, "viewer");

    await page.goto("/admin/categories");
    await expect(
      page.getByRole("heading", { name: "Categories" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /^New / })).toHaveCount(0);
  });
});
