// docs/UPLOAD_REFERENCES_PLAN.md §3: an image can't be deleted while a
// document or page block uses it, and a concurrent write and delete
// can't leave a dangling Media id between them.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineCollection } from "@/collections/types";
import { defineBlock } from "@/components/blocks/define";
import { UserError } from "./form-errors";
import { deleteMediaRow } from "./media";
import { prisma } from "./prisma";
import { assertReferencesExist, findReferrers } from "./references";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { defineSite } from "@/sites/define";

const tag = randomUUID().slice(0, 8);

const gallery = defineBlock({
  key: `test-gallery-${tag}`,
  name: "Gallery",
  fields: [{ name: "image", type: "upload" }],
});
const albums = defineCollection({
  slug: `test-albums-${tag}`,
  label: "Album",
  titleField: "name",
  fields: [
    { name: "name", type: "text" },
    { name: "cover", type: "upload" },
    {
      name: "pages",
      type: "array",
      fields: [{ name: "image", type: "upload" }],
    },
    { name: "content", type: "blocks" },
  ],
});
const configs = {
  collections: [albums],
  blocks: { [gallery.key]: gallery },
};

const created = {
  site: "",
  user: "",
  page: "",
  component: "",
};

async function image() {
  const media = await prisma.media.create({
    data: {
      filename: `test-${randomUUID()}.png`,
      url: `https://example.invalid/${randomUUID()}.png`,
      mimeType: "image/png",
      size: 1,
      uploaderId: created.user,
    },
  });
  return media;
}

async function album(name: string, data: object) {
  const document = await prisma.document.create({
    data: {
      siteId: created.site,
      collection: albums.slug,
      data: { name, ...data },
    },
  });
  return document.id;
}

beforeAll(async () => {
  const user = await prisma.user.create({
    data: { email: `media-${tag}@test.invalid` },
  });
  created.user = user.id;
  created.site = (await createSite()).id;
  const page = await prisma.page.create({
    data: {
      siteId: created.site,
      title: `Page ${tag}`,
      slug: `test-${tag}`,
      authorId: user.id,
    },
  });
  created.page = page.id;
  const component = await prisma.component.create({
    data: { key: gallery.key, name: "Gallery" },
  });
  created.component = component.id;
});

afterAll(async () => {
  await deleteSites([created.site]);
  await prisma.component.deleteMany({ where: { id: created.component } });
  await prisma.media.deleteMany({ where: { uploaderId: created.user } });
  await prisma.user.deleteMany({ where: { id: created.user } });
});

describe("findReferrers for an image", () => {
  it("finds uploads at any depth, and page blocks", async () => {
    const { id } = await image();
    await album("Cover", { cover: id });
    await album("Inside", { pages: [{}, { image: id }] });
    await album("Block", {
      content: [{ component: gallery.key, data: { image: id } }],
    });
    await album("Unrelated", { cover: "someone-else" });
    const block = await prisma.block.create({
      data: {
        pageId: created.page,
        componentId: created.component,
        order: 0,
        data: { image: id },
      },
    });

    const referrers = await prisma.$transaction((tx) =>
      findReferrers(tx, { kind: "media", id }, configs),
    );

    expect(
      referrers.map((r) =>
        r.kind === "document"
          ? r.title
          : r.kind === "site"
            ? r.name
            : r.pageTitle,
      ),
    ).toEqual(["Cover", "Inside", "Block", `Page ${tag}`]);
    expect(referrers[3]).toMatchObject({ kind: "block", id: block.id });
  });
});

describe("deleteMediaRow", () => {
  it("refuses while a document uses the image, naming it", async () => {
    const { id } = await image();
    await album("Holiday", { cover: id });

    const run = deleteMediaRow(id, configs);

    await expect(run).rejects.toThrow(UserError);
    await expect(deleteMediaRow(id, configs)).rejects.toThrow(
      `Can't delete: used by Album "Holiday". Remove those references first.`,
    );
    expect(await prisma.media.count({ where: { id } })).toBe(1);
  });

  // docs/SEO_PLAN.md §1: a page's share image is a column, not block data.
  it("refuses while a page uses the image to share, naming it", async () => {
    const { id } = await image();
    const page = await prisma.page.create({
      data: {
        siteId: created.site,
        title: `Shared ${tag}`,
        slug: `shared-${tag}`,
        authorId: created.user,
        seoImageId: id,
      },
    });

    await expect(deleteMediaRow(id, configs)).rejects.toThrow(
      `Can't delete: used by Page "Shared ${tag}" (share image). Remove those references first.`,
    );
    expect(await prisma.media.count({ where: { id } })).toBe(1);
    await prisma.page.delete({ where: { id: page.id } });
  });

  // docs/SEO_PLAN.md §2: a site's default share image, in its settings.
  it("refuses while a site's settings use the image, naming it", async () => {
    const { id } = await image();
    const site = await createSite();
    await prisma.site.update({
      where: { id: site.id },
      data: { settings: { seoDefaultImage: id } },
    });
    const withSite = {
      ...configs,
      sites: [defineSite({ slug: site.slug, name: "Shop", collections: [] })],
    };

    await expect(deleteMediaRow(id, withSite)).rejects.toThrow(
      `Can't delete: used by Site "Shop" settings. Remove those references first.`,
    );
    expect(await prisma.media.count({ where: { id } })).toBe(1);
    await deleteSites([site.id]);
  });

  it("deletes an unused image and returns its file's URL", async () => {
    const media = await image();

    await expect(deleteMediaRow(media.id, configs)).resolves.toEqual({
      url: media.url,
    });
    expect(await prisma.media.count({ where: { id: media.id } })).toBe(0);
  });

  it("isn't a form error when the image is already gone", async () => {
    const run = deleteMediaRow(`gone-${tag}`, configs);

    await expect(run).rejects.toThrow("Media not found");
    await expect(deleteMediaRow(`gone-${tag}`, configs)).rejects.not.toThrow(
      UserError,
    );
  });
});

describe("a write and a delete at the same time", () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 300));

  it("write first: the delete waits for it, then refuses", async () => {
    const { id } = await image();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const hasLock = new Promise<void>((resolve) => (locked = resolve));

    const write = prisma.$transaction(
      async (tx) => {
        await assertReferencesExist(
          tx,
          albums.fields,
          { cover: id },
          created.site,
        );
        locked();
        await held;
        await tx.document.create({
          data: {
            siteId: created.site,
            collection: albums.slug,
            data: { name: "Racer", cover: id },
          },
        });
      },
      { timeout: 10_000 },
    );
    await hasLock;

    let deleteSettled = false;
    const remove = deleteMediaRow(id, configs).finally(
      () => (deleteSettled = true),
    );

    await tick();
    expect(deleteSettled).toBe(false); // blocked on the writer's lock
    release();

    await write;
    await expect(remove).rejects.toThrow('used by Album "Racer"');
    expect(await prisma.media.count({ where: { id } })).toBe(1);
  });

  it("delete first: the write waits for it, then finds no image", async () => {
    const { id } = await image();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const hasLock = new Promise<void>((resolve) => (locked = resolve));

    // The same steps as deleteMediaRow, held open between them.
    const remove = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${id} FOR UPDATE`;
        expect(await findReferrers(tx, { kind: "media", id }, configs)).toEqual(
          [],
        );
        locked();
        await held;
        await tx.media.delete({ where: { id } });
      },
      { timeout: 10_000 },
    );
    await hasLock;

    let writeSettled = false;
    const write = prisma
      .$transaction((tx) =>
        assertReferencesExist(tx, albums.fields, { cover: id }, created.site),
      )
      .finally(() => (writeSettled = true));

    await tick();
    expect(writeSettled).toBe(false); // blocked on the delete's lock
    release();

    await remove;
    await expect(write).rejects.toThrow(`cover: no Media with id "${id}"`);
  });
});
