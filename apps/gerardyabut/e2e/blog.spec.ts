import { expect, test } from "@playwright/test";

// The blog (docs/BLOG_PLAN.md §2). The imported content has no posts, so
// these check the empty list and the 404s; posts themselves are covered
// by the unit and component tests.

test("/blog lists the posts, titled through the site's pattern", async ({
  page,
}) => {
  await page.goto("/blog");
  await expect(page).toHaveTitle("Blog | Gerard Yabut");
  await expect(
    page.getByRole("heading", { level: 1, name: "Blog" }),
  ).toBeVisible();
});

test("a page past the end or a bad page number is a 404", async ({ page }) => {
  expect((await page.goto("/blog?page=99"))?.status()).toBe(404);
  expect((await page.goto("/blog?page=0"))?.status()).toBe(404);
});

test("an unknown category or post is a 404", async ({ page }) => {
  expect((await page.goto("/blog?category=no-such-category"))?.status()).toBe(
    404,
  );
  expect((await page.goto("/blog/no-such-post"))?.status()).toBe(404);
});
