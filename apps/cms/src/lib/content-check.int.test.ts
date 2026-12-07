// docs/TYPED_CONFIG_PLAN.md §5: stored blocks and documents are checked
// against the configs in code, so a rename that forgot its data
// migration fails the deploy. The test database may hold other bad rows
// (old e2e runs), so these tests only look at the rows they create.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkStoredContent } from "./content-check";
import { defineSite } from "@/sites/define";
import { createSite, deleteSites, uniqueSiteSlug } from "@/test/site-fixtures";
import { prisma } from "./prisma";

const tag = randomUUID();
const ids = {
  site: "",
  user: "",
  page: "",
  heroCreated: false,
  unknownComponent: `test-${tag}`,
  validBlock: "",
  renamedBlock: "",
  unknownBlock: "",
  validDoc: "",
  invalidDoc: "",
  unknownDoc: "",
  danglingDoc: "",
  danglingCover: "",
};

beforeAll(async () => {
  const user = await prisma.user.create({
    data: { email: `content-check-${tag}@test.invalid` },
  });
  ids.user = user.id;
  ids.site = (await createSite()).id;
  const page = await prisma.page.create({
    data: {
      siteId: ids.site,
      title: "Content check",
      slug: `test-${tag}`,
      authorId: user.id,
    },
  });
  ids.page = page.id;

  const existingHero = await prisma.component.findUnique({
    where: { key: "hero" },
  });
  ids.heroCreated = !existingHero;
  const hero =
    existingHero ??
    (await prisma.component.create({ data: { key: "hero", name: "Hero" } }));
  const unknown = await prisma.component.create({
    data: { key: ids.unknownComponent, name: "Removed block" },
  });

  const block = (order: number, componentId: string, data: object) =>
    prisma.block.create({
      data: { order, pageId: page.id, componentId, data },
    });
  ids.validBlock = (await block(0, hero.id, { heading: "Hi" })).id;
  // ctaHref renamed to href in code, without a data migration.
  ids.renamedBlock = (
    await block(1, hero.id, { heading: "Hi", href: "/go" })
  ).id;
  ids.unknownBlock = (await block(2, unknown.id, { heading: "Hi" })).id;

  const doc = (collection: string, data: object) =>
    prisma.document.create({
      data: {
        siteId: ids.site,
        collection,
        slug: `test-${randomUUID()}`,
        data,
      },
    });
  ids.validDoc = (
    await doc("posts", { title: "Hi", slug: "hi", body: "x" })
  ).id;
  ids.invalidDoc = (await doc("posts", { title: "Hi", slug: "hi" })).id;
  ids.unknownDoc = (await doc(`test-${tag}`, {})).id;
  ids.danglingDoc = (
    await doc("posts", {
      title: "Hi",
      slug: "hi",
      body: "x",
      category: `missing-${tag}`,
    })
  ).id;
  ids.danglingCover = (
    await doc("posts", {
      title: "Hi",
      slug: "hi",
      body: "x",
      cover: `missing-media-${tag}`,
    })
  ).id;
});

afterAll(async () => {
  await deleteSites([ids.site]);
  await prisma.user.deleteMany({ where: { id: ids.user } });
  const keys = [ids.unknownComponent, ...(ids.heroCreated ? ["hero"] : [])];
  await prisma.component.deleteMany({ where: { key: { in: keys } } });
});

describe("checkStoredContent", () => {
  it("reports a block whose data no longer matches its config", async () => {
    const problems = await checkStoredContent();

    expect(problems).toContainEqual({
      kind: "block",
      id: ids.renamedBlock,
      pageId: ids.page,
      component: "hero",
      message: "href: is not an allowed property",
    });
  });

  it("reports a block whose component is no longer in code", async () => {
    const problems = await checkStoredContent();

    expect(problems).toContainEqual({
      kind: "block",
      id: ids.unknownBlock,
      pageId: ids.page,
      component: ids.unknownComponent,
      message: `Unknown component "${ids.unknownComponent}"`,
    });
  });

  it("reports documents that fail their collection, or have none", async () => {
    const problems = await checkStoredContent();

    expect(problems).toContainEqual({
      kind: "document",
      id: ids.invalidDoc,
      collection: "posts",
      message: expect.stringMatching(/^body: /),
    });
    expect(problems).toContainEqual({
      kind: "document",
      id: ids.unknownDoc,
      collection: `test-${tag}`,
      message: `Unknown collection "test-${tag}"`,
    });
  });

  it("doesn't report valid content", async () => {
    const reported = (await checkStoredContent()).map((p) => p.id);

    expect(reported).not.toContain(ids.validBlock);
    expect(reported).not.toContain(ids.validDoc);
  });
});

describe("checkStoredContent references", () => {
  it("reports a relationship whose target no longer exists", async () => {
    const problems = await checkStoredContent();

    expect(problems).toContainEqual({
      kind: "document",
      id: ids.danglingDoc,
      collection: "posts",
      message: `category: no Category with id "missing-${tag}"`,
    });
  });

  // docs/UPLOAD_REFERENCES_PLAN.md §2: posts' cover is a Media id.
  it("reports an upload whose image no longer exists", async () => {
    const problems = await checkStoredContent();

    expect(problems).toContainEqual({
      kind: "document",
      id: ids.danglingCover,
      collection: "posts",
      message: `cover: no Media with id "missing-media-${tag}"`,
    });
  });
});

// docs/MULTI_SITE_PLAN.md §6: content left behind by a site removed from
// code, and documents in a collection their site doesn't have.
describe("checkStoredContent sites", () => {
  const made = {
    known: "",
    knownSlug: "",
    orphan: "",
    orphanSlug: "",
    badSettings: "",
    badSettingsSlug: "",
    doc: "",
  };

  beforeAll(async () => {
    const known = await createSite();
    const orphan = await createSite();
    Object.assign(made, {
      known: known.id,
      knownSlug: known.slug,
      orphan: orphan.id,
      orphanSlug: orphan.slug,
    });
    const badSettings = await prisma.site.create({
      data: { slug: uniqueSiteSlug(), settings: { email: 42 } },
    });
    Object.assign(made, {
      badSettings: badSettings.id,
      badSettingsSlug: badSettings.slug,
    });
    made.doc = (
      await prisma.document.create({
        data: {
          siteId: known.id,
          collection: "categories",
          slug: `test-${randomUUID()}`,
          data: { name: "Misplaced", slug: "misplaced" },
        },
      })
    ).id;
  });

  afterAll(async () => {
    await deleteSites([made.known, made.orphan, made.badSettings]);
  });

  const check = () =>
    checkStoredContent({
      sites: {
        [made.knownSlug]: defineSite({
          slug: made.knownSlug,
          name: "Known",
          collections: ["posts"],
        }),
        [made.badSettingsSlug]: defineSite({
          slug: made.badSettingsSlug,
          name: "Bad settings",
          collections: [],
          settings: [{ name: "email", type: "text" }],
        }),
      },
    });

  it("reports a site that's no longer in code", async () => {
    expect(await check()).toContainEqual({
      kind: "site",
      id: made.orphan,
      slug: made.orphanSlug,
      message: `Site "${made.orphanSlug}" is not in the site registry: its pages and documents are orphaned`,
    });
  });

  it("reports a document in a collection its site doesn't have", async () => {
    const problems = await check();
    expect(problems).toContainEqual({
      kind: "document",
      id: made.doc,
      collection: "categories",
      message: `Collection "categories" is not on site "${made.knownSlug}"`,
    });
    expect(problems.map((p) => p.id)).not.toContain(made.known);
  });

  // docs/BLOCK_LIBRARIES_PLAN.md §2.
  it("reports a site whose stored settings fail its config", async () => {
    expect(await check()).toContainEqual({
      kind: "site",
      id: made.badSettings,
      slug: made.badSettingsSlug,
      message: expect.stringMatching(/^Settings: email: /),
    });
  });
});

// docs/ADMIN_UI_PLAN.md §6: a draft is a Version snapshot, published by
// whoever opens it next, so the newest draft of each page and document
// is checked too, with draft rules (required fields may be empty).
describe("checkStoredContent drafts", () => {
  const made = { page: "", doc: "", badDraft: "", okDraft: "", oldDraft: "" };

  beforeAll(async () => {
    const page = await prisma.page.create({
      data: {
        siteId: ids.site,
        title: "Drafts",
        slug: `test-drafts-${tag}`,
        authorId: ids.user,
      },
    });
    made.page = page.id;
    const doc = await prisma.document.create({
      data: {
        siteId: ids.site,
        collection: "posts",
        slug: `test-drafts-${tag}`,
        data: { title: "Hi", slug: "hi", body: "x" },
      },
    });
    made.doc = doc.id;
    const version = (
      target: { pageId: string } | { documentId: string },
      kind: "DRAFT" | "PUBLISHED",
      snapshot: object,
      createdAt: Date,
    ) =>
      prisma.version.create({ data: { ...target, kind, snapshot, createdAt } });

    // An older draft, already superseded by a published version.
    made.oldDraft = (
      await version(
        { pageId: page.id },
        "DRAFT",
        { blocks: [{ component: "hero", data: { href: "/old" } }] },
        new Date("2026-01-01"),
      )
    ).id;
    await version(
      { pageId: page.id },
      "PUBLISHED",
      { blocks: [] },
      new Date("2026-01-02"),
    );
    // The newest draft: a renamed prop, and a missing required heading.
    made.badDraft = (
      await version(
        { pageId: page.id },
        "DRAFT",
        {
          blocks: [
            { component: "hero", data: {} },
            { component: "hero", data: { heading: "Hi", href: "/go" } },
          ],
        },
        new Date("2026-01-03"),
      )
    ).id;
    // A document draft with its required body left empty.
    made.okDraft = (
      await version(
        { documentId: doc.id },
        "DRAFT",
        { title: "Hi", slug: "hi" },
        new Date("2026-01-03"),
      )
    ).id;
  });

  it("reports the newest draft when it fails its config", async () => {
    const problems = await checkStoredContent();

    expect(problems).toContainEqual({
      kind: "draft",
      id: made.badDraft,
      pageId: made.page,
      message: "Block 2 (hero): href: is not an allowed property",
    });
  });

  it("checks drafts with draft rules, and skips older drafts", async () => {
    const reported = (await checkStoredContent()).map((p) => p.id);

    expect(reported).not.toContain(made.okDraft);
    expect(reported).not.toContain(made.oldDraft);
  });
});
