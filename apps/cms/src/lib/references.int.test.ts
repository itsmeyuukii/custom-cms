// docs/RELATIONSHIPS_PLAN.md §2: a write's relationship targets must
// exist in their `to` collection (any status), checked against the real
// database inside the write's transaction. docs/MULTI_SITE_PLAN.md §3:
// and on the writer's own site.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Field } from "@/fields/types";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { UserError } from "./form-errors";
import { prisma } from "./prisma";
import { assertReferencesExist } from "./references";

let site = "";
let otherSite = "";
let draftCategory = "";
let post = "";
let otherSiteCategory = "";

beforeAll(async () => {
  site = (await createSite()).id;
  otherSite = (await createSite()).id;
  const create = async (collection: string, siteId = site) => {
    const document = await prisma.document.create({
      data: { siteId, collection, slug: `test-${randomUUID()}`, data: {} },
    });
    return document.id;
  };
  draftCategory = await create("categories"); // DRAFT by default
  post = await create("posts");
  otherSiteCategory = await create("categories", otherSite);
});

afterAll(async () => {
  await deleteSites([site, otherSite]);
});

const fields: Field[] = [
  { name: "category", type: "relationship", to: "categories" },
  { name: "more", type: "relationship", to: "categories", many: true },
];

function check(data: unknown) {
  return prisma.$transaction((tx) =>
    assertReferencesExist(tx, fields, data, site),
  );
}

describe("assertReferencesExist", () => {
  it("accepts targets that exist, drafts included", async () => {
    await expect(
      check({ category: draftCategory, more: [draftCategory] }),
    ).resolves.toBeUndefined();
  });

  it("accepts data with no references", async () => {
    await expect(check({})).resolves.toBeUndefined();
  });

  it("rejects an id that doesn't exist, naming the field and target", async () => {
    const run = check({ category: "missing-id" });

    await expect(run).rejects.toThrow(UserError);
    await expect(check({ category: "missing-id" })).rejects.toThrow(
      'category: no Category with id "missing-id"',
    );
  });

  it("rejects an id from another collection", async () => {
    await expect(check({ category: post })).rejects.toThrow(
      `category: no Category with id "${post}"`,
    );
  });

  it("reports every missing id in a many field", async () => {
    await expect(
      check({ more: [draftCategory, "gone-1", "gone-2"] }),
    ).rejects.toThrow(
      'more.1: no Category with id "gone-1"; more.2: no Category with id "gone-2"',
    );
  });

  // docs/MULTI_SITE_PLAN.md §3: a target on another site is refused,
  // and named as such rather than as missing.
  it("rejects a target on another site", async () => {
    await expect(
      check({ category: otherSiteCategory, more: [draftCategory, "gone"] }),
    ).rejects.toThrow(
      `category: Category "${otherSiteCategory}" is not on this site; more.1: no Category with id "gone"`,
    );
  });
});

// docs/UPLOAD_REFERENCES_PLAN.md §1-§2: an upload field's target is a
// Media row, checked and locked the same way.
describe("assertReferencesExist with uploads", () => {
  const uploadFields: Field[] = [
    { name: "cover", type: "upload" },
    { name: "category", type: "relationship", to: "categories" },
  ];
  let user = "";
  let image = "";

  beforeAll(async () => {
    const created = await prisma.user.create({
      data: { email: `uploads-${randomUUID()}@test.invalid` },
    });
    user = created.id;
    const media = await prisma.media.create({
      data: {
        filename: "cover.png",
        url: "https://example.invalid/cover.png",
        mimeType: "image/png",
        size: 1,
        uploaderId: user,
      },
    });
    image = media.id;
  });

  afterAll(async () => {
    await prisma.media.deleteMany({ where: { uploaderId: user } });
    await prisma.user.deleteMany({ where: { id: user } });
  });

  const checkUploads = (data: unknown) =>
    prisma.$transaction((tx) =>
      assertReferencesExist(tx, uploadFields, data, site),
    );

  it("accepts an image that exists", async () => {
    await expect(
      checkUploads({ cover: image, category: draftCategory }),
    ).resolves.toBeUndefined();
  });

  it("rejects a missing image, with the relationship problems too", async () => {
    await expect(
      checkUploads({ cover: "no-such-image", category: "gone" }),
    ).rejects.toThrow(
      'cover: no Media with id "no-such-image"; category: no Category with id "gone"',
    );
  });

  it("doesn't take a document's id as an image", async () => {
    await expect(checkUploads({ cover: draftCategory })).rejects.toThrow(
      `cover: no Media with id "${draftCategory}"`,
    );
  });

  it("locks the image until the write commits", async () => {
    let releaseWrite!: () => void;
    const held = new Promise<void>((resolve) => (releaseWrite = resolve));
    let checked!: () => void;
    const locked = new Promise<void>((resolve) => (checked = resolve));

    const write = prisma.$transaction(async (tx) => {
      await assertReferencesExist(tx, uploadFields, { cover: image }, site);
      checked();
      await held;
    });
    await locked;

    // A delete's FOR UPDATE can't take the row while the write holds it.
    await expect(
      prisma.$transaction(
        (tx) =>
          tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${image} FOR UPDATE NOWAIT`,
      ),
    ).rejects.toThrow(/could not obtain lock/);

    releaseWrite();
    await write;
  });
});
