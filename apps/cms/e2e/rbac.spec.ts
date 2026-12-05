import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";

/**
 * Reads the hidden fields React renders into the "New Page" form to bind
 * it to its Server Action (their names depend on how the action is wired,
 * e.g. `$ACTION_ID_...` or `$ACTION_REF_...`), so a test can replay the
 * action with a different session's cookies - the point being to prove
 * the server rejects it, not just that the UI hides the button.
 */
async function createPageActionFields(page: Page) {
  await page.goto("/admin/sites/my-portfolio/pages/new");
  const fields = await page
    .locator('form:has(input[name="slug"]) input[type="hidden"]')
    .evaluateAll((inputs) =>
      Object.fromEntries(
        (inputs as HTMLInputElement[]).map((i) => [i.name, i.value]),
      ),
    );
  expect(Object.keys(fields).some((name) => name.startsWith("$ACTION"))).toBe(
    true,
  );
  return fields;
}

function postCreatePage(
  page: Page,
  actionFields: Record<string, string>,
  slug: string,
) {
  return page.request.post("/admin/sites/my-portfolio/pages/new", {
    multipart: { ...actionFields, title: `E2E ${slug}`, slug },
    maxRedirects: 0,
  });
}

async function pageSlugsVisibleTo(page: Page) {
  await page.goto("/admin/sites/my-portfolio/pages");
  return page.locator("tbody td:nth-child(2)").allTextContents();
}

test.describe("rbac", () => {
  test("viewer sees no write controls and is redirected from /admin/sites/my-portfolio/pages/new", async ({
    page,
  }) => {
    await loginAndWait(page, "viewer");

    await page.goto("/admin/sites/my-portfolio/pages");
    await expect(page.getByRole("heading", { name: "Pages" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New Page" })).toHaveCount(0);

    await page.goto("/admin/sites/my-portfolio/pages/new");
    await expect(page).toHaveURL(/\/admin\/sites\/my-portfolio\/pages$/);
  });

  test("viewer does not see Roles or Users in the sidebar", async ({
    page,
  }) => {
    await loginAndWait(page, "viewer");
    await expect(page.getByRole("link", { name: "Media" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Roles" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  });

  test("admin sees Roles and Users in the sidebar", async ({ page }) => {
    await loginAndWait(page, "admin");
    await expect(page.getByRole("link", { name: "Roles" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toBeVisible();
  });

  test("editor can create a page through the real server action", async ({
    page,
  }) => {
    await loginAndWait(page, "editor");
    const slug = `e2e-editor-${Date.now()}`;

    await page.goto("/admin/sites/my-portfolio/pages/new");
    await page.getByLabel("Title").fill(`E2E ${slug}`);
    await page.getByLabel("Slug").fill(slug);
    await page.getByRole("button", { name: "Create" }).click();

    // Not just any /admin/sites/my-portfolio/pages/<x> - "new" is the form we started on.
    await expect(page).toHaveURL(
      /\/admin\/sites\/my-portfolio\/pages\/(?!new$)[^/]+$/,
    );
    expect(await pageSlugsVisibleTo(page)).toContain(`/${slug}`);
  });

  test("server action rejects a viewer even when called directly", async ({
    browser,
  }) => {
    // Editor session: supplies the action id and a positive control.
    const editorContext = await browser.newContext();
    const editor = await editorContext.newPage();
    await loginAndWait(editor, "editor");
    const actionFields = await createPageActionFields(editor);

    const controlSlug = `e2e-control-${Date.now()}`;
    const control = await postCreatePage(editor, actionFields, controlSlug);
    // Redirect to the new page's detail view = the action really ran.
    expect(control.status()).toBe(303);
    expect(await pageSlugsVisibleTo(editor)).toContain(`/${controlSlug}`);

    // Same request, viewer session.
    const viewerContext = await browser.newContext();
    const viewer = await viewerContext.newPage();
    await loginAndWait(viewer, "viewer");

    const blockedSlug = `e2e-blocked-${Date.now()}`;
    const blocked = await postCreatePage(viewer, actionFields, blockedSlug);
    expect(blocked.status()).toBe(500);
    expect(await pageSlugsVisibleTo(editor)).not.toContain(`/${blockedSlug}`);

    await editorContext.close();
    await viewerContext.close();
  });
});
