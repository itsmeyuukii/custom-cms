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
