import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";

/** Creates a draft page on the portfolio and opens its edit view. */
async function createPage(page: Page, slug: string, title = `E2E ${slug}`) {
  await page.goto("/admin/sites/gerardyabut/pages/new");
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  await page.getByLabel("Slug").fill(slug);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(
    /\/admin\/sites\/gerardyabut\/pages\/(?!new$)[^/]+$/,
  );
}

/** Adds a block from the page's "Add block" menu. */
async function addBlock(page: Page, name: string) {
  await page.getByRole("button", { name: "Add block" }).click();
  await page.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click();
}

/**
 * Saves the page's form as a draft or publishes it (docs/ADMIN_UI_PLAN.md
 * §5), and waits for it to land.
 */
async function save(page: Page, intent: "draft" | "publish" = "publish") {
  // The message stays up from an earlier save: wait for this one's request.
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === new URL(page.url()).pathname,
  );
  await page
    .getByRole("button", {
      name: intent === "draft" ? "Save draft" : "Publish changes",
    })
    .click();
  expect((await saved).ok()).toBe(true);
  await expect(
    page.getByText(intent === "draft" ? "Draft saved." : "Published.", {
      exact: true,
    }),
  ).toBeVisible();
}

async function liveHeadings(page: Page, slug: string) {
  const response = await page.request.get(
    `/api/v1/sites/gerardyabut/pages/${slug}`,
  );
  const blocks: { data: { heading?: string } }[] = (await response.json()).data
    .blocks;
  return blocks.map((block) => block.data.heading);
}

test.describe("pages", () => {
  test("editor creates a page, adds a block, publishes it, then archives it", async ({
    page,
  }) => {
    const slug = `e2e-page-${Date.now()}`;
    const title = `E2E Page ${slug}`;
    const heading = `Hello from ${slug}`;

    await loginAndWait(page, "editor");
    await createPage(page, slug, title);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("Draft", { exact: true })).toBeVisible();

    // A draft is never served publicly.
    expect(
      (await page.request.get(`/sites/gerardyabut/${slug}`)).status(),
    ).toBe(404);

    // Add a Hero inline, as a form generated from its fields
    await addBlock(page, "Hero");
    await page
      .getByRole("textbox", { name: "Heading", exact: true })
      .fill(heading);
    await page.getByLabel("CTA label").fill("Read more");
    await page.getByLabel("CTA link").fill("/about");
    await save(page, "draft");
    await page.reload();
    await expect(
      page.getByRole("heading", { level: 3, name: `Hero: ${heading}` }),
    ).toBeVisible();
    await expect(page.getByText("What's live is unchanged")).toBeVisible();

    // A draft isn't public, but its editor can preview it.
    expect(
      (await page.request.get(`/sites/gerardyabut/${slug}`)).status(),
    ).toBe(404);
    // The draft banner's "Preview draft" opens it in a new tab.
    const [preview] = await Promise.all([
      page.context().waitForEvent("page"),
      page.getByRole("link", { name: "Preview draft" }).click(),
    ]);
    await expect(preview).toHaveURL(
      new RegExp(`/sites/gerardyabut/${slug}\\?draft=1$`),
    );
    await expect(preview.getByText(heading)).toBeVisible();
    await expect(preview.getByRole("status")).toContainText("Draft preview");
    await preview.close();

    // Publish: status flips, the public route now renders the block
    await save(page, "publish");
    await expect(page.getByRole("button", { name: "Unpublish" })).toBeVisible();
    await expect(page.getByRole("link", { name: "View live" })).toBeVisible();

    const live = await page.request.get(`/sites/gerardyabut/${slug}`);
    expect(live.status()).toBe(200);
    expect(await live.text()).toContain(heading);
    const api = await page.request.get(
      `/api/v1/sites/gerardyabut/pages/${slug}`,
    );
    const [block] = (await api.json()).data.blocks;
    // Optional fields left empty aren't stored.
    expect(block.data).toEqual({
      heading,
      ctaLabel: "Read more",
      ctaHref: "/about",
    });

    // Listed in the admin index with its status
    // (searched, since the list is paginated: docs/ADMIN_UI_PLAN.md §6)
    await page.goto(`/admin/sites/gerardyabut/pages?q=${slug}`);
    const row = page.getByRole("row").filter({ hasText: `/${slug}` });
    await expect(row).toContainText("Published");

    // Archive: pulled from the public site again
    await row.getByRole("link", { name: title }).click();
    await page.getByRole("button", { name: "Archive" }).click();
    await expect(
      page.getByRole("button", { name: "Restore as draft" }),
    ).toBeVisible();
    expect(
      (await page.request.get(`/sites/gerardyabut/${slug}`)).status(),
    ).toBe(404);
  });

  // docs/ADMIN_UI_PLAN.md §6: blocks are reordered, hidden and removed
  // inline, and the site follows on save.
  test("editor reorders, hides and removes blocks", async ({ page }) => {
    const slug = `e2e-blocks-${Date.now()}`;
    await loginAndWait(page, "editor");
    await createPage(page, slug);

    for (const heading of ["First", "Second", "Third"]) {
      await addBlock(page, "Hero");
      await page
        .getByRole("textbox", { name: "Heading", exact: true })
        .last()
        .fill(heading);
    }
    await save(page);
    await expect(page.getByRole("button", { name: "Unpublish" })).toBeVisible();
    expect(await liveHeadings(page, slug)).toEqual([
      "First",
      "Second",
      "Third",
    ]);

    await page.getByRole("button", { name: "Move Hero: Third up" }).click();
    await page.getByRole("button", { name: "Hide Hero: First" }).click();
    await page.getByRole("button", { name: "Remove Hero: Second" }).click();
    await save(page);
    expect(await liveHeadings(page, slug)).toEqual(["Third"]);

    // Hidden, not gone: it's still in the admin, and shows again.
    await page.reload();
    await expect(page.getByText("Hidden", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Show Hero: First" }).click();
    await save(page);
    expect(await liveHeadings(page, slug)).toEqual(["First", "Third"]);
  });

  // docs/ADMIN_UI_PLAN.md §5: a draft of a live page leaves the site as it
  // is until it's published, can be discarded, and every save is a
  // version that can be opened again.
  test("editor drafts changes to a live page, then publishes or discards them", async ({
    page,
  }) => {
    const slug = `e2e-drafts-${Date.now()}`;
    await loginAndWait(page, "editor");
    await createPage(page, slug);
    await addBlock(page, "Hero");
    const heading = page.getByRole("textbox", { name: "Heading", exact: true });
    await heading.fill("Live");
    await save(page);
    expect(await liveHeadings(page, slug)).toEqual(["Live"]);

    // A draft: the site doesn't change, the preview does.
    await heading.fill("Drafted");
    await save(page, "draft");
    expect(await liveHeadings(page, slug)).toEqual(["Live"]);
    const preview = await page.request.get(
      `/sites/gerardyabut/${slug}?draft=1`,
    );
    expect(await preview.text()).toContain("Drafted");
    // Reopened, the editor shows the draft.
    await page.reload();
    await expect(heading).toHaveValue("Drafted");

    // Publishing it changes the site.
    await save(page);
    expect(await liveHeadings(page, slug)).toEqual(["Drafted"]);

    // Discarding a draft brings back what's live.
    await heading.fill("Thrown away");
    await save(page, "draft");
    await page.getByRole("button", { name: "Discard draft" }).click();
    await expect(heading).toHaveValue("Drafted");
    expect(await liveHeadings(page, slug)).toEqual(["Drafted"]);

    // The first published version opens from the Versions tab, and
    // publishing it restores it.
    await page.getByRole("tab", { name: "Versions" }).click();
    await page
      .getByRole("link", { name: /^Open the version from/ })
      .last()
      .click();
    await expect(page.getByText("An earlier version")).toBeVisible();
    await expect(heading).toHaveValue("Live");
    await save(page);
    expect(await liveHeadings(page, slug)).toEqual(["Live"]);
  });

  // docs/SEO_PLAN.md §1: the SEO tab's fields reach the public API.
  test("editor sets a page's SEO fields", async ({ page }) => {
    const slug = `e2e-seo-${Date.now()}`;
    await loginAndWait(page, "editor");
    await createPage(page, slug);

    await page.getByRole("tab", { name: "SEO" }).click();
    await page.getByLabel("SEO title").fill("Search title");
    await page.getByLabel("SEO description").fill("Search description");
    // docs/SEO_PLAN.md §4: the preview and counters follow the typing.
    const preview = page.getByRole("figure", { name: "Search preview" });
    await expect(preview).toContainText(`/${slug}`);
    await expect(preview).toContainText("Search title |");
    await expect(preview).toContainText("Search description");
    await expect(page.getByText("12 / 60", { exact: true })).toBeVisible();
    await page.getByLabel("Hide from search engines").check();
    await page.getByLabel("Canonical URL").fill("javascript:alert(1)");
    await page.getByRole("button", { name: "Publish changes" }).click();
    await expect(page.getByText(/canonical/)).toBeVisible();

    await page.getByLabel("Canonical URL").fill("https://example.dev/seo");
    await save(page, "publish");

    const api = await page.request.get(
      `/api/v1/sites/gerardyabut/pages/${slug}`,
    );
    expect((await api.json()).data).toMatchObject({
      seoTitle: "Search title",
      seoDesc: "Search description",
      seoImage: null,
      noindex: true,
      canonical: "https://example.dev/seo",
    });

    await page.reload();
    await page.getByRole("tab", { name: "SEO" }).click();
    await expect(page.getByLabel("Hide from search engines")).toBeChecked();
  });

  test("a Card Grid whose cards don't match its fields is not saved", async ({
    page,
  }) => {
    const slug = `e2e-invalid-block-${Date.now()}`;
    await loginAndWait(page, "editor");
    await createPage(page, slug);
    const pageUrl = page.url();

    // A card needs a `title`: the server says so, not the browser.
    await addBlock(page, "Card Grid");
    await page.getByRole("button", { name: "Add Cards" }).click();
    const description = page.getByRole("textbox", { name: "Description" });
    await description.fill("no title");
    await page.getByRole("button", { name: "Publish changes" }).click();

    // The editor sees why, and keeps what they typed to fix it.
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      `Block 1 (Card Grid): cards.0: must have required property 'title'`,
    );
    await expect(description).toHaveValue("no title");

    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(pageUrl);
    await expect(page.getByRole("button", { name: /Card Grid/ })).toHaveCount(
      0,
    );
  });

  test("a Hero with a javascript: link is not saved (SECURITY_REVIEW #9)", async ({
    page,
  }) => {
    const slug = `e2e-unsafe-link-${Date.now()}`;
    await loginAndWait(page, "editor");
    await createPage(page, slug);
    const pageUrl = page.url();

    await addBlock(page, "Hero");
    await page
      .getByRole("textbox", { name: "Heading", exact: true })
      .fill("Hi");
    await page.getByLabel("CTA label").fill("Click");
    await page.getByLabel("CTA link").fill("javascript:alert(1)");
    // Drafts relax required fields only: an unsafe link is refused too.
    await page.getByRole("button", { name: "Save draft" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      `Block 1 (Hero): ctaHref: must be a path on this site (/...), a #anchor, or an http, https or mailto URL`,
    );
    await expect(page.getByLabel("CTA link")).toHaveValue(
      "javascript:alert(1)",
    );

    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(pageUrl);
    await expect(page.getByRole("button", { name: /Hero/ })).toHaveCount(0);
  });

  test("creating a page with a slug that's taken says so", async ({ page }) => {
    const slug = `e2e-dup-${Date.now()}`;

    await loginAndWait(page, "editor");
    for (const attempt of [1, 2]) {
      await page.goto("/admin/sites/gerardyabut/pages/new");
      await page
        .getByRole("textbox", { name: "Title", exact: true })
        .fill(`E2E ${slug} ${attempt}`);
      await page.getByLabel("Slug").fill(slug);
      await page.getByRole("button", { name: "Create" }).click();
      if (attempt === 1) {
        await expect(page).toHaveURL(
          /\/admin\/sites\/gerardyabut\/pages\/(?!new$)[^/]+$/,
        );
      }
    }

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "That slug is already in use",
    );
    await expect(page).toHaveURL(/\/admin\/sites\/gerardyabut\/pages\/new$/);
    await expect(
      page.getByRole("textbox", { name: "Title", exact: true }),
    ).toHaveValue(`E2E ${slug} 2`);
  });

  test("viewer can open a page but has no write controls", async ({
    browser,
  }) => {
    // Editor creates the page the viewer will look at.
    const editorContext = await browser.newContext();
    const editor = await editorContext.newPage();
    await loginAndWait(editor, "editor");
    const slug = `e2e-viewer-${Date.now()}`;
    await editor.goto("/admin/sites/gerardyabut/pages/new");
    await editor
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`E2E ${slug}`);
    await editor.getByLabel("Slug").fill(slug);
    await editor.getByRole("button", { name: "Create" }).click();
    await expect(editor).toHaveURL(
      /\/admin\/sites\/gerardyabut\/pages\/(?!new$)[^/]+$/,
    );
    const detailUrl = editor.url();
    await editorContext.close();

    const viewerContext = await browser.newContext();
    const viewer = await viewerContext.newPage();
    await loginAndWait(viewer, "viewer");
    await viewer.goto(detailUrl);

    await expect(
      viewer.getByRole("heading", { name: `E2E ${slug}` }),
    ).toBeVisible();
    for (const name of [
      "Publish changes",
      "Save draft",
      "Archive",
      "Add block",
    ]) {
      await expect(viewer.getByRole("button", { name })).toHaveCount(0);
    }
    await expect(viewer.getByRole("textbox", { name: "Title" })).toBeDisabled();
    await viewerContext.close();
  });
});
