// docs/ADMIN_UI_PLAN.md §6, phase 4: a page is saved as one form. Blocks
// keep their rows (by id), are reordered, hidden and removed in one
// transaction, and every block is checked before anything is written.

import { randomUUID } from "node:crypto";
import type { Site } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { currentDraft, listVersions } from "@/lib/versions";
import { publishPage, savePageContent, savePageDraft } from "./page-save";

const tag = randomUUID().slice(0, 8);
let site: Site;
let authorId = "";
const allowed = ["hero", "card-grid"];

beforeAll(async () => {
  site = await createSite();
  authorId = (
    await prisma.user.create({
      data: { email: `page-save-${tag}@test.invalid` },
    })
  ).id;
});

afterAll(async () => {
  await deleteSites([site.id]);
  await prisma.user.delete({ where: { id: authorId } });
});

async function pageWithBlocks(slug: string, headings: string[]) {
  const component = await prisma.component.upsert({
    where: { key: "hero" },
    update: {},
    create: { key: "hero", name: "Hero" },
  });
  return prisma.page.create({
    data: {
      siteId: site.id,
      slug,
      title: slug,
      authorId,
      blocks: {
        create: headings.map((heading, order) => ({
          order,
          data: { heading },
          componentId: component.id,
        })),
      },
    },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
}

function blocksOf(pageId: string) {
  return prisma.block.findMany({
    where: { pageId },
    orderBy: { order: "asc" },
    include: { component: true },
  });
}

describe("savePageContent", () => {
  it("reorders, hides, edits, adds and removes blocks, keeping their rows", async () => {
    const page = await pageWithBlocks(`p-${tag}-1`, ["One", "Two", "Three"]);
    const [one, two] = page.blocks;

    await savePageContent(
      page.id,
      {
        title: "New title",
        slug: `p-${tag}-1b`,
        seoTitle: "SEO",
        seoDesc: null,
        seoImage: null,
        noindex: false,
        canonical: null,
        blocks: [
          {
            id: two.id,
            component: "hero",
            data: { heading: "Two!" },
            hidden: true,
          },
          {
            id: one.id,
            component: "hero",
            data: { heading: "One" },
            hidden: false,
          },
          {
            component: "card-grid",
            data: { cards: [{ title: "C" }] },
            hidden: false,
          },
        ],
      },
      { allowedBlocks: allowed },
    );

    const saved = await prisma.page.findUniqueOrThrow({
      where: { id: page.id },
    });
    expect(saved).toMatchObject({
      title: "New title",
      slug: `p-${tag}-1b`,
      seoTitle: "SEO",
      seoDesc: null,
    });
    const blocks = await blocksOf(page.id);
    expect(
      blocks.map((b) => [b.component.key, b.data, b.hidden, b.order]),
    ).toEqual([
      ["hero", { heading: "Two!" }, true, 0],
      ["hero", { heading: "One" }, false, 1],
      ["card-grid", { cards: [{ title: "C" }] }, false, 2],
    ]);
    expect(blocks[0].id).toBe(two.id);
    expect(blocks[1].id).toBe(one.id);
  });

  it("writes nothing when one block is invalid", async () => {
    const page = await pageWithBlocks(`p-${tag}-2`, ["Keep"]);
    await expect(
      savePageContent(
        page.id,
        {
          title: "Changed",
          slug: page.slug,
          seoTitle: null,
          seoDesc: null,
          seoImage: null,
          noindex: false,
          canonical: null,
          blocks: [
            {
              id: page.blocks[0].id,
              component: "hero",
              data: {},
              hidden: false,
            },
          ],
        },
        { allowedBlocks: allowed },
      ),
    ).rejects.toThrow(/Block 1 \(Hero\).*heading/);
    expect(
      (await prisma.page.findUniqueOrThrow({ where: { id: page.id } })).title,
    ).toBe(page.slug);
    expect((await blocksOf(page.id)).map((b) => b.data)).toEqual([
      { heading: "Keep" },
    ]);
  });

  it("refuses a block the site doesn't use", async () => {
    const page = await pageWithBlocks(`p-${tag}-3`, []);
    await expect(
      savePageContent(
        page.id,
        {
          title: "A",
          slug: page.slug,
          seoTitle: null,
          seoDesc: null,
          seoImage: null,
          noindex: false,
          canonical: null,
          blocks: [{ component: "card-grid", data: {}, hidden: false }],
        },
        { allowedBlocks: ["hero"] },
      ),
    ).rejects.toThrow(
      new UserError(`"Card Grid" blocks aren't used on this site`),
    );
  });

  // An id that isn't this page's (a restored version's block deleted
  // since, or another page's) is a new block: never another page's row.
  it("treats a block id that isn't this page's as a new block", async () => {
    const other = await pageWithBlocks(`p-${tag}-4`, ["Theirs"]);
    const page = await pageWithBlocks(`p-${tag}-5`, []);
    await expect(
      savePageContent(
        page.id,
        {
          title: "A",
          slug: page.slug,
          seoTitle: null,
          seoDesc: null,
          seoImage: null,
          noindex: false,
          canonical: null,
          blocks: [
            {
              id: other.blocks[0].id,
              component: "hero",
              data: { heading: "Mine" },
              hidden: false,
            },
          ],
        },
        { allowedBlocks: allowed },
      ),
    ).resolves.toBeUndefined();
    expect((await blocksOf(other.id)).map((b) => b.data)).toEqual([
      { heading: "Theirs" },
    ]);
    const mine = await blocksOf(page.id);
    expect(mine.map((b) => b.data)).toEqual([{ heading: "Mine" }]);
    expect(mine[0].id).not.toBe(other.blocks[0].id);
  });

  it("says so when the slug is taken on the site", async () => {
    const taken = await pageWithBlocks(`p-${tag}-6`, []);
    const page = await pageWithBlocks(`p-${tag}-7`, []);
    await expect(
      savePageContent(
        page.id,
        {
          title: "A",
          slug: taken.slug,
          seoTitle: null,
          seoDesc: null,
          seoImage: null,
          noindex: false,
          canonical: null,
          blocks: [],
        },
        { allowedBlocks: allowed },
      ),
    ).rejects.toThrow(
      new UserError(`A page with the slug "${taken.slug}" already exists`),
    );
  });
});

// docs/ADMIN_UI_PLAN.md §5: a draft is stored as a version and leaves the
// live rows alone; publishing writes the rows, the status and a version.
describe("drafts and publishing", () => {
  const input = (slug: string, heading: string | undefined) => ({
    title: "Draft title",
    slug,
    seoTitle: null,
    seoDesc: null,
    seoImage: null,
    noindex: false,
    canonical: null,
    blocks: [
      {
        component: "hero",
        data: heading === undefined ? {} : { heading },
        hidden: false,
      },
    ],
  });

  it("saves a draft without touching the page, required fields relaxed", async () => {
    const page = await pageWithBlocks(`p-${tag}-d1`, ["Live"]);
    await savePageDraft(page.id, input(page.slug, undefined), {
      allowedBlocks: allowed,
      authorId,
    });

    const draft = await currentDraft({ pageId: page.id });
    expect(draft?.snapshot).toMatchObject({
      title: "Draft title",
      blocks: [{ component: "hero", data: {} }],
    });
    expect(
      (await prisma.page.findUniqueOrThrow({ where: { id: page.id } })).title,
    ).toBe(page.slug);
    expect((await blocksOf(page.id)).map((b) => b.data)).toEqual([
      { heading: "Live" },
    ]);
  });

  it("still checks a draft's blocks for everything but required", async () => {
    const page = await pageWithBlocks(`p-${tag}-d2`, []);
    await expect(
      savePageDraft(
        page.id,
        {
          ...input(page.slug, "Hi"),
          blocks: [
            {
              component: "hero",
              data: { ctaHref: "javascript:alert(1)" },
              hidden: false,
            },
          ],
        },
        { allowedBlocks: allowed, authorId },
      ),
    ).rejects.toThrow("Block 1 (Hero): ctaHref");
    await expect(
      savePageDraft(page.id, input(page.slug, "Hi"), {
        allowedBlocks: ["card-grid"],
        authorId,
      }),
    ).rejects.toThrow(`"Hero" blocks aren't used on this site`);
    expect(await listVersions({ pageId: page.id })).toEqual([]);
  });

  it("publishes: rows, status and a version, and the draft is done", async () => {
    const page = await pageWithBlocks(`p-${tag}-d3`, ["Old"]);
    await savePageDraft(page.id, input(page.slug, "New"), {
      allowedBlocks: allowed,
      authorId,
    });
    await publishPage(page.id, input(page.slug, "New"), {
      allowedBlocks: allowed,
      authorId,
    });

    const saved = await prisma.page.findUniqueOrThrow({
      where: { id: page.id },
    });
    expect(saved).toMatchObject({ title: "Draft title", status: "PUBLISHED" });
    expect((await blocksOf(page.id)).map((b) => b.data)).toEqual([
      { heading: "New" },
    ]);
    expect(await currentDraft({ pageId: page.id })).toBeNull();
    expect(
      (await listVersions({ pageId: page.id })).map((v) => v.kind),
    ).toEqual(["PUBLISHED", "DRAFT"]);
  });

  it("refuses to publish what a draft may leave unfinished", async () => {
    const page = await pageWithBlocks(`p-${tag}-d4`, []);
    await expect(
      publishPage(page.id, input(page.slug, undefined), {
        allowedBlocks: allowed,
        authorId,
      }),
    ).rejects.toThrow(/Block 1 \(Hero\).*heading/);
    expect(
      (await prisma.page.findUniqueOrThrow({ where: { id: page.id } })).status,
    ).toBe("DRAFT");
    expect(await listVersions({ pageId: page.id })).toEqual([]);
  });
});

// docs/SEO_PLAN.md §1: the share image, noindex and canonical URL are
// saved with the page, checked like any upload or link field.
describe("SEO fields", () => {
  const seoInput = (slug: string, seo: object) => ({
    title: "SEO page",
    slug,
    seoTitle: "Search title",
    seoDesc: "Search description",
    seoImage: null,
    noindex: false,
    canonical: null,
    blocks: [],
    ...seo,
  });

  it("publishes them to the page and its version", async () => {
    const page = await pageWithBlocks(`p-${tag}-s1`, []);
    const media = await prisma.media.create({
      data: {
        filename: `seo-${tag}.png`,
        url: `https://example.invalid/seo-${tag}.png`,
        mimeType: "image/png",
        size: 1,
        uploaderId: authorId,
      },
    });
    try {
      const input = seoInput(page.slug, {
        seoImage: media.id,
        noindex: true,
        canonical: "https://example.dev/elsewhere",
      });
      await publishPage(page.id, input, { allowedBlocks: allowed, authorId });

      expect(
        await prisma.page.findUniqueOrThrow({ where: { id: page.id } }),
      ).toMatchObject({
        seoImageId: media.id,
        noindex: true,
        canonical: "https://example.dev/elsewhere",
      });
      const [version] = await listVersions({ pageId: page.id });
      expect(version.snapshot).toMatchObject({
        seoImage: media.id,
        noindex: true,
        canonical: "https://example.dev/elsewhere",
      });
    } finally {
      await prisma.page.update({
        where: { id: page.id },
        data: { seoImageId: null },
      });
      await prisma.media.delete({ where: { id: media.id } });
    }
  });

  it("refuses a share image that doesn't exist", async () => {
    const page = await pageWithBlocks(`p-${tag}-s2`, []);
    await expect(
      publishPage(page.id, seoInput(page.slug, { seoImage: `gone-${tag}` }), {
        allowedBlocks: allowed,
        authorId,
      }),
    ).rejects.toThrow(`seoImage: no Media with id "gone-${tag}"`);
  });

  it("refuses an unsafe canonical URL, in a draft too", async () => {
    const page = await pageWithBlocks(`p-${tag}-s3`, []);
    const input = seoInput(page.slug, { canonical: "javascript:alert(1)" });
    for (const save of [publishPage, savePageDraft]) {
      await expect(
        save(page.id, input, { allowedBlocks: allowed, authorId }),
      ).rejects.toThrow(UserError);
    }
    expect(await listVersions({ pageId: page.id })).toEqual([]);
  });
});
