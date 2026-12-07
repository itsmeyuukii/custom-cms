// docs/MULTI_SITE_PLAN.md §2-§3: the Site row is created the first time
// something is written to the site (reads never write), and pages are
// unique and found per site.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { deleteSites } from "@/test/site-fixtures";
import { listPublishedPages, findPublishedPage } from "./pages";
import { ensureSite, findSiteId } from "./site";

const tag = randomUUID().slice(0, 8);
const siteIds: string[] = [];
let authorId = "";

beforeAll(async () => {
  authorId = (
    await prisma.user.create({ data: { email: `sites-${tag}@test.invalid` } })
  ).id;
});

afterAll(async () => {
  await deleteSites(siteIds);
  await prisma.user.delete({ where: { id: authorId } });
});

describe("ensureSite and findSiteId", () => {
  it("finds no id for a site with no row, without creating one", async () => {
    const slug = `test-${tag}-unwritten`;
    expect(await findSiteId(slug)).toBeNull();
    expect(await prisma.site.count({ where: { slug } })).toBe(0);
  });

  it("creates the row once, then returns the same one", async () => {
    const slug = `test-${tag}-ensured`;
    const first = await ensureSite(slug);
    siteIds.push(first.id);
    const second = await ensureSite(slug);

    expect(second.id).toBe(first.id);
    expect(await findSiteId(slug)).toBe(first.id);
  });
});

describe("pages per site", () => {
  let a = "";
  let b = "";

  beforeAll(async () => {
    a = (await ensureSite(`test-${tag}-a`)).id;
    b = (await ensureSite(`test-${tag}-b`)).id;
    siteIds.push(a, b);
    const page = (
      siteId: string,
      title: string,
      status: "DRAFT" | "PUBLISHED",
    ) =>
      prisma.page.create({
        data: { siteId, slug: "about", title, status, authorId },
      });
    await page(a, "About A", "PUBLISHED");
    await page(b, "About B", "PUBLISHED");
    await prisma.page.create({
      data: { siteId: a, slug: "draft", title: "Draft", authorId },
    });
  });

  it("lets two sites both have the same slug", async () => {
    expect((await findPublishedPage(a, "about"))?.title).toBe("About A");
    expect((await findPublishedPage(b, "about"))?.title).toBe("About B");
  });

  it("still refuses the same slug twice on one site", async () => {
    await expect(
      prisma.page.create({
        data: { siteId: a, slug: "about", title: "Again", authorId },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("finds only published pages, with their blocks", async () => {
    expect(await findPublishedPage(a, "draft")).toBeNull();
    expect(await findPublishedPage(a, "about")).toMatchObject({ blocks: [] });
  });

  it("lists only the site's own published pages", async () => {
    const { pages, total } = await listPublishedPages(a, {
      page: 1,
      pageSize: 10,
    });
    expect(pages.map((page) => page.title)).toEqual(["About A"]);
    expect(total).toBe(1);
  });
});

// docs/ADMIN_UI_PLAN.md §8 phase 4: a hidden block stays on the page in
// the admin, but the public API and render leave it out.
describe("hidden blocks", () => {
  it("are left out of a published page", async () => {
    const siteId = (await ensureSite(`test-${tag}-hidden`)).id;
    siteIds.push(siteId);
    const component = await prisma.component.upsert({
      where: { key: "hero" },
      update: {},
      create: { key: "hero", name: "Hero" },
    });
    await prisma.page.create({
      data: {
        siteId,
        slug: "home",
        title: "Home",
        status: "PUBLISHED",
        authorId,
        blocks: {
          create: [
            { order: 0, data: { heading: "Shown" }, componentId: component.id },
            {
              order: 1,
              data: { heading: "Hidden" },
              componentId: component.id,
              hidden: true,
            },
          ],
        },
      },
    });

    const page = await findPublishedPage(siteId, "home");
    expect(page?.blocks.map((block) => block.data)).toEqual([
      { heading: "Shown" },
    ]);
  });
});
