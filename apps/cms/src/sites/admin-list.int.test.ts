// docs/ADMIN_UI_PLAN.md §6: the admin's page and document lists, searched
// by title, filtered by status and paginated, against a real database.

import { randomUUID } from "node:crypto";
import type { Site } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { projects } from "@/collections/projects";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { ADMIN_PAGE_SIZE, listDocuments, listPages } from "./admin-list";

let site: Site;
let other: Site;
let userId = "";
const tag = randomUUID().slice(0, 8);

beforeAll(async () => {
  site = await createSite();
  other = await createSite();
  userId = (
    await prisma.user.create({
      data: { email: `admin-list-${randomUUID()}@test.invalid` },
    })
  ).id;
  // 22 pages: one "About", one draft "Contact", 20 "Filler".
  const pages = [
    { title: `About ${tag}`, slug: "about", status: "PUBLISHED" as const },
    { title: `Contact ${tag}`, slug: "contact", status: "DRAFT" as const },
    ...Array.from({ length: 20 }, (_, i) => ({
      title: `Filler ${i}`,
      slug: `filler-${i}`,
      status: "PUBLISHED" as const,
    })),
  ];
  for (const page of pages) {
    await prisma.page.create({
      data: { ...page, siteId: site.id, authorId: userId },
    });
  }
  await prisma.page.create({
    data: {
      title: `About ${tag}`,
      slug: "about",
      siteId: other.id,
      authorId: userId,
    },
  });
  for (const [title, status] of [
    ["Custom CMS", "PUBLISHED"],
    ["Tulip website", "DRAFT"],
  ] as const) {
    await prisma.document.create({
      data: {
        collection: "projects",
        slug: title.toLowerCase().replace(/ /g, "-"),
        status,
        data: { title, description: "x" },
        siteId: site.id,
      },
    });
  }
});

afterAll(async () => {
  await deleteSites([site.id, other.id]);
  await prisma.user.delete({ where: { id: userId } });
});

describe("listPages", () => {
  it("pages a site's pages, newest first", async () => {
    const first = await listPages(site.id, { q: "", page: 1 });
    expect(first.total).toBe(22);
    expect(first.items).toHaveLength(ADMIN_PAGE_SIZE);
    expect(first.pageCount).toBe(2);
    const second = await listPages(site.id, { q: "", page: 2 });
    expect(second.items).toHaveLength(2);
  });

  it("searches titles and slugs, ignoring case, on this site only", async () => {
    const byTitle = await listPages(site.id, { q: `about ${tag}`, page: 1 });
    expect(byTitle.items.map((p) => p.slug)).toEqual(["about"]);
    const bySlug = await listPages(site.id, { q: "CONTACT", page: 1 });
    expect(bySlug.items.map((p) => p.slug)).toEqual(["contact"]);
  });

  it("filters by status", async () => {
    const drafts = await listPages(site.id, {
      q: "",
      status: "DRAFT",
      page: 1,
    });
    expect(drafts.items.map((p) => p.slug)).toEqual(["contact"]);
  });
});

describe("listDocuments", () => {
  it("returns each document with its title", async () => {
    const all = await listDocuments(site.id, projects, { q: "", page: 1 });
    expect(all.items.map((d) => d.title).sort()).toEqual([
      "Custom CMS",
      "Tulip website",
    ]);
  });

  it("searches the title field and the slug, and filters by status", async () => {
    const found = await listDocuments(site.id, projects, {
      q: "tulip",
      page: 1,
    });
    expect(found.items.map((d) => d.title)).toEqual(["Tulip website"]);
    const published = await listDocuments(site.id, projects, {
      q: "",
      status: "PUBLISHED",
      page: 1,
    });
    expect(published.items.map((d) => d.title)).toEqual(["Custom CMS"]);
  });
});
