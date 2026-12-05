// docs/TYPED_CONFIG_PLAN.md §5: stored blocks and documents are checked
// against the configs in code, so a rename that forgot its data
// migration fails the deploy. The test database may hold other bad rows
// (old e2e runs), so these tests only look at the rows they create.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkStoredContent } from "./content-check";
import { prisma } from "./prisma";

const tag = randomUUID();
const ids = {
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
  const page = await prisma.page.create({
    data: { title: "Content check", slug: `test-${tag}`, authorId: user.id },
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
      data: { collection, slug: `test-${randomUUID()}`, data },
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
  await prisma.page.deleteMany({ where: { id: ids.page } });
  await prisma.document.deleteMany({
    where: {
      id: {
        in: [
          ids.validDoc,
          ids.invalidDoc,
          ids.unknownDoc,
          ids.danglingDoc,
          ids.danglingCover,
        ],
      },
    },
  });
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
