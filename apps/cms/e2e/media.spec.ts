import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";
import { createMediaRow, trackCleanUp } from "./media-fixtures";

/** Picks an image for an upload field through its "Choose" dialog. */
async function pickImage(page: Page, field: string, filename: string) {
  const group = page.getByRole("group", { name: field });
  const dialog = page.getByRole("dialog", { name: "Choose an image" });
  if (!(await dialog.isVisible())) {
    await group.getByRole("button", { name: "Choose" }).click();
  }
  await dialog.getByRole("searchbox", { name: "Search images" }).fill(filename);
  await dialog.getByRole("button", { name: filename }).click();
  await expect(group.getByText(filename)).toBeVisible();
}

// 1x1 transparent PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test.describe("media permissions", () => {
  test("viewer sees no upload form", async ({ page }) => {
    await loginAndWait(page, "viewer");
    await page.goto("/admin/media");
    await expect(page.getByRole("heading", { name: "Media" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Upload" })).toHaveCount(0);
  });

  test("editor sees the upload form but no Delete buttons", async ({
    page,
  }) => {
    await loginAndWait(page, "editor");
    await page.goto("/admin/media");
    await expect(page.getByRole("button", { name: "Upload" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  });

  test("an unsupported file type is rejected before anything is stored", async ({
    page,
  }) => {
    await loginAndWait(page, "editor");
    await page.goto("/admin/media");

    const filename = `e2e-bad-${Date.now()}.txt`;
    // The input's `accept` is only a browser hint; setInputFiles bypasses it,
    // so this exercises the server-side type check.
    await page.getByLabel("File").setInputFiles({
      name: filename,
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
    await page.getByRole("button", { name: "Upload" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      'Unsupported file type "text/plain"',
    );

    await page.goto("/admin/media");
    await expect(page.getByText(filename)).toHaveCount(0);
  });
});

// Real upload/delete go to Vercel Blob, so they need a read/write token.
// CI has none (and shouldn't write to a real store), so this runs locally
// where .env provides one, and is skipped otherwise.
test.describe("media upload and delete", () => {
  test.skip(
    !process.env.BLOB_READ_WRITE_TOKEN,
    "needs BLOB_READ_WRITE_TOKEN (real Vercel Blob store)",
  );

  test("editor uploads, admin deletes, and the blob is really gone", async ({
    browser,
  }) => {
    const filename = `e2e-${Date.now()}.png`;

    const editorContext = await browser.newContext();
    const editor = await editorContext.newPage();
    await loginAndWait(editor, "editor");
    await editor.goto("/admin/media");
    await editor.getByLabel("File").setInputFiles({
      name: filename,
      mimeType: "image/png",
      buffer: PNG,
    });
    await editor.getByLabel("Alt text (optional)").fill("e2e pixel");
    await editor.getByRole("button", { name: "Upload" }).click();

    const item = editor.getByRole("listitem").filter({ hasText: filename });
    await expect(item).toBeVisible();
    const url = await item.getByRole("textbox").inputValue();
    expect((await editor.request.get(url)).status()).toBe(200);
    await editorContext.close();

    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await loginAndWait(admin, "admin");
    await admin.goto("/admin/media");
    const adminItem = admin.getByRole("listitem").filter({ hasText: filename });
    await adminItem.getByRole("button", { name: "Delete" }).click();
    await expect(adminItem).toHaveCount(0);

    await expect
      .poll(async () => (await admin.request.get(url)).status())
      .toBe(404);
    await adminContext.close();
  });
});

// docs/UPLOAD_REFERENCES_PLAN.md §3: an image in use can't be deleted.
// The image is inserted directly (media-fixtures.ts), so CI runs this.
test.describe("media in use", () => {
  const made = trackCleanUp();

  test("an image a post uses can't be deleted until the post lets go", async ({
    page,
  }) => {
    test.slow(); // several submissions under the full parallel suite
    const stamp = Date.now();
    const filename = `e2e-cover-${stamp}.svg`;
    const postTitle = `E2E Uses Image ${stamp}`;
    const postSlug = `e2e-uses-image-${stamp}`;
    const media = await createMediaRow(filename);
    made.mediaIds.push(media.id);
    made.documentSlugs.push(postSlug);

    {
      await loginAndWait(page, "admin");
      await page.goto("/admin/sites/gerardyabut/c/posts/new");
      await page
        .getByRole("textbox", { name: "Title", exact: true })
        .fill(postTitle);
      await page.getByLabel("Slug").fill(postSlug);
      await page.getByLabel("Body").fill("Has a cover.");
      await pickImage(page, "Cover", filename);
      await page.getByRole("button", { name: "Create" }).click();
      await expect(page).toHaveURL(
        /\/admin\/sites\/gerardyabut\/c\/posts\/(?!new$)[^/]+$/,
      );
      const postUrl = page.url();

      await page.goto("/admin/media");
      const item = page.getByRole("listitem").filter({ hasText: filename });
      await item.getByRole("button", { name: "Delete" }).click();
      await expect(item.getByRole("alert")).toHaveText(
        `Can't delete: used by Post "${postTitle}". Remove those references first.`,
      );
      await page.reload();
      await expect(item).toBeVisible();

      // Once the post no longer uses it, the delete goes through.
      await page.goto(postUrl);
      await page
        .getByRole("group", { name: "Cover" })
        .getByRole("button", { name: "Remove" })
        .click();
      const saved = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith(new URL(postUrl).pathname),
      );
      await page.getByRole("button", { name: "Publish changes" }).click();
      expect((await saved).ok()).toBe(true);

      await page.goto("/admin/media");
      await item.getByRole("button", { name: "Delete" }).click();
      await expect(item).toHaveCount(0);
      await page.reload();
      await expect(page.getByText(filename)).toHaveCount(0);
    }
  });
});

// docs/ADMIN_UI_PLAN.md §4: the cover is picked in a dialog of thumbnails.
test.describe("media picker", () => {
  const made = trackCleanUp();

  test("editor picks a post's cover from the library", async ({ page }) => {
    const stamp = Date.now();
    const filename = `e2e-pick-${stamp}.svg`;
    const postSlug = `e2e-picked-cover-${stamp}`;
    const media = await createMediaRow(filename);
    made.mediaIds.push(media.id);
    made.documentSlugs.push(postSlug);

    {
      await loginAndWait(page, "editor");
      await page.goto("/admin/sites/gerardyabut/c/posts/new");
      await page
        .getByRole("textbox", { name: "Title", exact: true })
        .fill(`E2E Picked Cover ${stamp}`);
      await page.getByLabel("Slug").fill(postSlug);
      await page.getByLabel("Body").fill("Has a picked cover.");
      const cover = page.getByRole("group", { name: "Cover" });
      await expect(cover.getByText("No image")).toBeVisible();
      await cover.getByRole("button", { name: "Choose" }).click();
      const dialog = page.getByRole("dialog", { name: "Choose an image" });
      await expect(
        dialog.locator(`img[src="${media.url}"]`).first(),
      ).toBeVisible();
      await pickImage(page, "Cover", filename);
      await expect(dialog).toHaveCount(0);
      await page.getByRole("button", { name: "Create" }).click();
      await expect(page).toHaveURL(
        /\/admin\/sites\/gerardyabut\/c\/posts\/(?!new$)[^/]+$/,
      );

      await page.reload();
      await expect(cover.getByText(filename)).toBeVisible();
      await expect(cover.locator(`img[src="${media.url}"]`)).toBeVisible();
    }
  });
});
