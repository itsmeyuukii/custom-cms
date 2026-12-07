import { expect, test, type Page } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/MULTI_SITE_PLAN.md §4: the admin edits one site at a time, under
// /admin/sites/[site]. `e2e-site` is registered only when the server
// runs with CMS_E2E_SITE=1 (playwright.config.ts); it has posts but no
// categories.
const PORTFOLIO = "/admin/sites/gerardyabut";
const E2E = "/admin/sites/e2e-site";

test.describe("sites in the admin", () => {
  test("the same page slug on two sites, each listed on its own", async ({
    page,
  }) => {
    test.slow(); // two creates and four lists under the full suite
    const slug = `e2e-both-${Date.now()}`;
    await loginAndWait(page, "editor");

    const ids: string[] = [];
    for (const [base, title] of [
      [PORTFOLIO, `Portfolio ${slug}`],
      [E2E, `E2E site ${slug}`],
    ]) {
      await page.goto(`${base}/pages/new`);
      await page
        .getByRole("textbox", { name: "Title", exact: true })
        .fill(title);
      await page.getByLabel("Slug").fill(slug);
      await page.getByRole("button", { name: "Create" }).click();
      await expect(page).toHaveURL(new RegExp(`${base}/pages/(?!new$)[^/]+$`));
      ids.push(page.url().split("/").pop()!);
    }

    await page.goto(`${PORTFOLIO}/pages?q=${slug}`);
    const rows = page.getByRole("row").filter({ hasText: `/${slug}` });
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText(`Portfolio ${slug}`);

    await page.goto(`${E2E}/pages?q=${slug}`);
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText(`E2E site ${slug}`);

    // A record opened under another site's URL doesn't exist there.
    const crossed = await page.goto(`${E2E}/pages/${ids[0]}`);
    expect(crossed?.status()).toBe(404);
  });

  test("an unknown site, or a collection the site lacks, is a 404", async ({
    page,
  }) => {
    await loginAndWait(page, "editor");
    expect((await page.goto("/admin/sites/nope/pages"))?.status()).toBe(404);
    expect((await page.goto(`${E2E}/c/categories`))?.status()).toBe(404);
    expect((await page.goto(`${E2E}/c/categories/new`))?.status()).toBe(404);
    expect((await page.goto(`${E2E}/c/posts`))?.status()).toBe(200);
  });

  test("the switcher keeps the section, and the sidebar follows the site", async ({
    page,
  }) => {
    await loginAndWait(page, "editor");
    await page.goto(`${PORTFOLIO}/c/posts`);
    const nav = page.getByRole("navigation", { name: "Sidebar" });
    await expect(nav.getByRole("link", { name: "Categories" })).toBeVisible();

    await nav.getByRole("button", { name: /Gerard Yabut/ }).click();
    await page.getByRole("menuitem", { name: "E2E Site" }).click();
    await expect(page).toHaveURL(`${E2E}/c/posts`);
    await expect(nav.getByRole("link", { name: "Posts" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Categories" })).toHaveCount(0);
  });
});

// docs/MULTI_SITE_PLAN.md §5 (phase 3): the public API and the CMS's own
// render name the site in the path, and never serve another site's page.
test.describe("sites in the public API and render", () => {
  test("a published page is served under its own site only", async ({
    page,
  }) => {
    const slug = `e2e-public-${Date.now()}`;
    await loginAndWait(page, "editor");
    await page.goto(`${E2E}/pages/new`);
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`Public ${slug}`);
    await page.getByLabel("Slug").fill(slug);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(new RegExp(`${E2E}/pages/(?!new$)[^/]+$`));
    await page.getByRole("button", { name: "Publish changes" }).click();
    await expect(page.getByRole("button", { name: "Unpublish" })).toBeVisible();

    const api = await page.request.get(`/api/v1/sites/e2e-site/pages/${slug}`);
    expect(api.status()).toBe(200);
    expect((await api.json()).data.title).toBe(`Public ${slug}`);
    expect(
      (
        await page.request.get(`/api/v1/sites/gerardyabut/pages/${slug}`)
      ).status(),
    ).toBe(404);
    expect(
      (await page.request.get(`/api/v1/sites/nope/pages/${slug}`)).status(),
    ).toBe(404);

    expect((await page.request.get(`/sites/e2e-site/${slug}`)).status()).toBe(
      200,
    );
    expect(
      (await page.request.get(`/sites/gerardyabut/${slug}`)).status(),
    ).toBe(404);
  });

  // Phase 5: the unscoped aliases are gone; every read names its site.
  test("the unscoped API no longer answers", async ({ request }) => {
    for (const path of [
      "/api/v1/pages",
      "/api/v1/pages/home",
      "/api/v1/posts",
      "/api/v1/posts/hello",
    ]) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
    expect((await request.get("/api/v1/sites/gerardyabut/posts")).ok()).toBe(
      true,
    );
  });
});

// These write e2e-site's one domain, so they run one after the other.
test.describe("site settings", () => {
  test.describe.configure({ mode: "serial" });

  test("an admin sets the site's domain, and pages link to it", async ({
    page,
  }) => {
    await loginAndWait(page, "admin");
    await page.goto(`${E2E}/settings`);
    const domain = page.getByLabel("Domain");

    await domain.fill("http://e2e.example.dev");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Domain must be an https:// address",
    );

    await domain.fill("https://e2e.example.dev/");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload();
    await expect(domain).toHaveValue("https://e2e.example.dev");

    const slug = `e2e-live-${Date.now()}`;
    await page.goto(`${E2E}/pages/new`);
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`Live ${slug}`);
    await page.getByLabel("Slug").fill(slug);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(new RegExp(`${E2E}/pages/(?!new$)[^/]+$`));
    await page.getByRole("button", { name: "Publish changes" }).click();
    await expect(page.getByRole("link", { name: "View live" })).toHaveAttribute(
      "href",
      `https://e2e.example.dev/${slug}`,
    );
  });

  // docs/BLOCK_LIBRARIES_PLAN.md §2: site details (sites:settings) are an
  // editor's to change; the domain (sites:manage) stays an admin's.
  test("an editor edits the site details, not the domain", async ({ page }) => {
    await loginAndWait(page, "editor");
    await page.goto(`${E2E}/pages`);
    await page
      .getByRole("navigation", { name: "Sidebar" })
      .getByRole("link", { name: "Settings" })
      .click();
    await expect(page).toHaveURL(`${E2E}/settings`);
    await expect(page.getByLabel("Domain")).toHaveCount(0);

    const email = `e2e-${Date.now()}@example.dev`;
    const details = page.locator('form:has(input[name="email"])');
    await details
      .getByRole("textbox", { name: "Name", exact: true })
      .fill("E2E Person");
    await details.getByRole("textbox", { name: "Email" }).fill(email);
    await details.getByRole("button", { name: "Save details" }).click();
    await expect(details.getByText("Saved.")).toBeVisible();

    const api = await page.request.get("/api/v1/sites/e2e-site");
    expect((await api.json()).data.settings).toEqual({
      name: "E2E Person",
      email,
    });
  });

  test("a viewer can't open the site settings", async ({ page }) => {
    await loginAndWait(page, "viewer");
    await page.goto(`${E2E}/pages`);
    await expect(
      page
        .getByRole("navigation", { name: "Sidebar" })
        .getByRole("link", { name: "Settings" }),
    ).toHaveCount(0);
    await page.goto(`${E2E}/settings`);
    await expect(page).toHaveURL(`${E2E}/pages`);
  });

  // The UI hiding the form isn't the protection: the action checks too.
  test("the domain action refuses an editor even when called directly", async ({
    browser,
  }) => {
    const post = (page: Page, fields: Record<string, string>, domain: string) =>
      page.request.post(`${E2E}/settings`, {
        multipart: { ...fields, domain },
        maxRedirects: 0,
      });
    const domainShownTo = async (page: Page) => {
      await page.goto(`${E2E}/settings`);
      return page.getByLabel("Domain").inputValue();
    };

    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await loginAndWait(admin, "admin");
    await admin.goto(`${E2E}/settings`);
    const fields = await admin
      .locator('form:has(input[name="domain"]) input[type="hidden"]')
      .evaluateAll((inputs) =>
        Object.fromEntries(
          (inputs as HTMLInputElement[]).map((i) => [i.name, i.value]),
        ),
      );
    const stamp = Date.now();
    expect(
      (await post(admin, fields, `https://a${stamp}.example.dev`)).ok(),
    ).toBe(true);
    expect(await domainShownTo(admin)).toBe(`https://a${stamp}.example.dev`);

    const editorContext = await browser.newContext();
    const editor = await editorContext.newPage();
    await loginAndWait(editor, "editor");
    expect(
      (await post(editor, fields, `https://e${stamp}.example.dev`)).status(),
    ).toBe(500);
    expect(await domainShownTo(admin)).toBe(`https://a${stamp}.example.dev`);

    await adminContext.close();
    await editorContext.close();
  });
});

// docs/BLOCK_LIBRARIES_PLAN.md §1, §3: block libraries mix on one page,
// and a site offers only the libraries it lists.
test.describe("block libraries", () => {
  test("a page mixes a core block and a gerardyabut block", async ({
    page,
  }) => {
    test.slow(); // a create, a save and a publish
    const slug = `e2e-mix-${Date.now()}`;
    await loginAndWait(page, "editor");
    await page.goto(`${PORTFOLIO}/pages/new`);
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`Mix ${slug}`);
    await page.getByLabel("Slug").fill(slug);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(
      new RegExp(`${PORTFOLIO}/pages/(?!new$)[^/]+$`),
    );

    const addBlock = async (name: string) => {
      await page.getByRole("button", { name: "Add block" }).click();
      await page
        .getByRole("menuitem", { name: new RegExp(`^${name}`) })
        .click();
    };
    await addBlock("Hero");
    await page
      .getByRole("textbox", { name: "Heading", exact: true })
      .fill("Core hero");
    await addBlock("Portfolio Services");
    await page
      .getByRole("textbox", { name: "Heading", exact: true })
      .last()
      .fill("What I do");
    await page.getByRole("button", { name: "Add Services" }).click();
    await page
      .getByRole("group", { name: "Services" })
      .getByRole("textbox", { name: "Title" })
      .fill("System design");
    await page.getByRole("button", { name: "Publish changes" }).click();
    await expect(page.getByText("Published.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Unpublish" })).toBeVisible();

    const api = await page.request.get(
      `/api/v1/sites/gerardyabut/pages/${slug}`,
    );
    const blocks = (await api.json()).data.blocks;
    expect(
      blocks.map((b: { component: { key: string } }) => b.component.key),
    ).toEqual(["hero", "gerardyabut-services"]);
    expect(blocks[1].data.services).toEqual([{ title: "System design" }]);

    // The CMS's own preview renders both.
    const live = await (
      await page.request.get(`/sites/gerardyabut/${slug}`)
    ).text();
    expect(live).toContain("Core hero");
    expect(live).toContain("System design");
  });

  test("a site offers only the libraries it lists", async ({ page }) => {
    await loginAndWait(page, "editor");
    await page.goto(`${E2E}/pages/new`);
    const slug = `e2e-core-only-${Date.now()}`;
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .fill(`Core only ${slug}`);
    await page.getByLabel("Slug").fill(slug);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(new RegExp(`${E2E}/pages/(?!new$)[^/]+$`));
    await page.getByRole("button", { name: "Add block" }).click();
    const menu = page.getByRole("menu", { name: "Blocks" });
    await expect(menu.getByRole("menuitem", { name: /^Hero/ })).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: /^Portfolio/ }),
    ).toHaveCount(0);
  });
});
