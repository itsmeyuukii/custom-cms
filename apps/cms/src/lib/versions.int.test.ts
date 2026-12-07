// docs/ADMIN_UI_PLAN.md §5: versions of a page or document. The editor
// opens the newest draft when it's newer than what's published, discard
// drops those drafts, and only the newest versions are kept.

import { randomUUID } from "node:crypto";
import type { Site } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import {
  currentDraft,
  discardDraft,
  listVersions,
  saveVersion,
} from "./versions";

const tag = randomUUID().slice(0, 8);
let site: Site;
let authorId = "";

beforeAll(async () => {
  site = await createSite();
  authorId = (
    await prisma.user.create({
      data: { email: `versions-${tag}@test.invalid`, name: "Ver Author" },
    })
  ).id;
});

afterAll(async () => {
  await deleteSites([site.id]);
  await prisma.user.delete({ where: { id: authorId } });
});

async function newPage(slug: string) {
  const page = await prisma.page.create({
    data: { siteId: site.id, slug: `${slug}-${tag}`, title: slug, authorId },
  });
  return { pageId: page.id };
}

describe("versions", () => {
  it("has no current draft until one is saved after the last publish", async () => {
    const target = await newPage("drafts");
    expect(await currentDraft(target)).toBeNull();

    await saveVersion(prisma, target, "DRAFT", { title: "One" }, authorId);
    expect((await currentDraft(target))?.snapshot).toEqual({ title: "One" });

    await saveVersion(prisma, target, "PUBLISHED", { title: "One" }, authorId);
    expect(await currentDraft(target)).toBeNull();

    await saveVersion(prisma, target, "DRAFT", { title: "Two" }, authorId);
    await saveVersion(prisma, target, "DRAFT", { title: "Three" }, authorId);
    expect((await currentDraft(target))?.snapshot).toEqual({ title: "Three" });
  });

  it("discards only the drafts after the last publish", async () => {
    const target = await newPage("discard");
    await saveVersion(
      prisma,
      target,
      "DRAFT",
      { title: "Old draft" },
      authorId,
    );
    await saveVersion(prisma, target, "PUBLISHED", { title: "Live" }, authorId);
    await saveVersion(prisma, target, "DRAFT", { title: "New" }, authorId);
    await saveVersion(prisma, target, "DRAFT", { title: "Newer" }, authorId);

    await discardDraft(target);

    expect(await currentDraft(target)).toBeNull();
    expect(
      (await listVersions(target)).map((v) => [v.kind, v.snapshot]),
    ).toEqual([
      ["PUBLISHED", { title: "Live" }],
      ["DRAFT", { title: "Old draft" }],
    ]);
  });

  it("lists newest first, with the author's name", async () => {
    const target = await newPage("list");
    await saveVersion(prisma, target, "DRAFT", { title: "A" }, authorId);
    await saveVersion(prisma, target, "PUBLISHED", { title: "B" }, null);
    const versions = await listVersions(target);
    expect(versions.map((v) => [v.kind, v.authorName])).toEqual([
      ["PUBLISHED", null],
      ["DRAFT", "Ver Author"],
    ]);
  });

  it("keeps only the newest versions", async () => {
    const target = await newPage("prune");
    for (const n of [1, 2, 3, 4]) {
      await saveVersion(prisma, target, "DRAFT", { n }, authorId, { keep: 3 });
    }
    expect((await listVersions(target)).map((v) => v.snapshot)).toEqual([
      { n: 4 },
      { n: 3 },
      { n: 2 },
    ]);
  });

  it("keeps a document's versions apart from a page's", async () => {
    const page = await newPage("apart");
    const document = await prisma.document.create({
      data: { siteId: site.id, collection: "posts", data: {}, authorId },
    });
    await saveVersion(prisma, page, "DRAFT", { title: "Page" }, authorId);
    await saveVersion(
      prisma,
      { documentId: document.id },
      "DRAFT",
      { title: "Doc" },
      authorId,
    );
    expect((await currentDraft({ documentId: document.id }))?.snapshot).toEqual(
      { title: "Doc" },
    );
    expect((await currentDraft(page))?.snapshot).toEqual({ title: "Page" });
  });
});
