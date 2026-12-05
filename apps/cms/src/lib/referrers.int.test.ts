// docs/RELATIONSHIPS_PLAN.md §3: a document can't be deleted while other
// documents or blocks reference it, found with JSONB containment, and a
// concurrent write and delete can't leave a dangling id between them.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineCollection } from "@/collections/types";
import { defineBlock } from "@/components/blocks/define";
import { UserError } from "./form-errors";
import { prisma } from "./prisma";
import {
  assertNotReferenced,
  assertReferencesExist,
  findReferrers,
} from "./references";
import { createSite, deleteSites } from "@/test/site-fixtures";

const tag = randomUUID().slice(0, 8);

const quote = defineBlock({
  key: `test-quote-${tag}`,
  name: "Quote",
  fields: [{ name: "by", type: "relationship", to: "categories" }],
});
const books = defineCollection({
  slug: `test-books-${tag}`,
  label: "Book",
  titleField: "name",
  fields: [
    { name: "name", type: "text" },
    { name: "category", type: "relationship", to: "categories" },
    { name: "more", type: "relationship", to: "categories", many: true },
    { name: "content", type: "blocks" },
  ],
});
const configs = {
  collections: [books],
  blocks: { [quote.key]: quote },
};

const created = {
  site: "",
  user: "",
  page: "",
  component: "",
};

async function category() {
  const document = await prisma.document.create({
    data: {
      siteId: created.site,
      collection: "categories",
      slug: `test-${randomUUID()}`,
      data: {},
    },
  });
  return {
    kind: "document" as const,
    id: document.id,
    collection: "categories",
  };
}

async function book(name: string, data: object) {
  const document = await prisma.document.create({
    data: {
      siteId: created.site,
      collection: books.slug,
      data: { name, ...data },
    },
  });
  return document.id;
}

beforeAll(async () => {
  const user = await prisma.user.create({
    data: { email: `referrers-${tag}@test.invalid` },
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
    data: { key: quote.key, name: "Quote" },
  });
  created.component = component.id;
});

afterAll(async () => {
  await deleteSites([created.site]);
  await prisma.component.deleteMany({ where: { id: created.component } });
  await prisma.user.deleteMany({ where: { id: created.user } });
});

describe("findReferrers", () => {
  it("finds direct, many, and blocks references, and page blocks", async () => {
    const target = await category();
    const other = await category();
    const direct = await book("Direct", { category: target.id });
    const many = await book("Many", { more: [other.id, target.id] });
    const nested = await book("Nested", {
      content: [{ component: quote.key, data: { by: target.id } }],
    });
    await book("Unrelated", { category: other.id });
    const block = await prisma.block.create({
      data: {
        order: 0,
        pageId: created.page,
        componentId: created.component,
        data: { by: target.id },
      },
    });

    const referrers = await prisma.$transaction((tx) =>
      findReferrers(tx, target, configs),
    );

    expect(referrers).toEqual(
      expect.arrayContaining([
        {
          kind: "document",
          id: direct,
          collection: books.slug,
          title: "Direct",
        },
        { kind: "document", id: many, collection: books.slug, title: "Many" },
        {
          kind: "document",
          id: nested,
          collection: books.slug,
          title: "Nested",
        },
        {
          kind: "block",
          id: block.id,
          pageId: created.page,
          pageTitle: `Page ${tag}`,
        },
      ]),
    );
    expect(referrers).toHaveLength(4);
  });

  it("finds nothing for a document no one references", async () => {
    const target = await category();

    await expect(
      prisma.$transaction((tx) => findReferrers(tx, target, configs)),
    ).resolves.toEqual([]);
  });
});

describe("assertNotReferenced", () => {
  it("refuses with a readable list of what uses it", async () => {
    const target = await category();
    await book("Dune", { category: target.id });

    const run = prisma.$transaction((tx) =>
      assertNotReferenced(tx, target, configs),
    );

    await expect(run).rejects.toThrow(UserError);
    await expect(
      prisma.$transaction((tx) => assertNotReferenced(tx, target, configs)),
    ).rejects.toThrow(
      'Can\'t delete: used by Book "Dune". Remove those references first.',
    );
  });

  it("names the first five and counts the rest", async () => {
    const target = await category();
    for (const name of ["A", "B", "C", "D", "E", "F", "G"]) {
      await book(name, { category: target.id });
    }

    await expect(
      prisma.$transaction((tx) => assertNotReferenced(tx, target, configs)),
    ).rejects.toThrow(
      /^Can't delete: used by (Book "[A-G]", ){4}Book "[A-G]" and 2 more\. Remove those references first\.$/,
    );
  });
});

// The two orders a concurrent write and delete can run in (§3).
describe("a write and a delete at the same time", () => {
  const fields = books.fields;
  const tick = () => new Promise((resolve) => setTimeout(resolve, 300));

  it("write first: the delete waits for it, then refuses", async () => {
    const target = await category();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const hasLock = new Promise<void>((resolve) => (locked = resolve));

    const write = prisma.$transaction(
      async (tx) => {
        await assertReferencesExist(
          tx,
          fields,
          { category: target.id },
          created.site,
        );
        locked();
        await held;
        await tx.document.create({
          data: {
            siteId: created.site,
            collection: books.slug,
            data: { name: "Racer", category: target.id },
          },
        });
      },
      { timeout: 10_000 },
    );
    await hasLock;

    let deleteSettled = false;
    const remove = prisma
      .$transaction(
        async (tx) => {
          await assertNotReferenced(tx, target, configs);
          await tx.document.delete({ where: { id: target.id } });
        },
        { timeout: 10_000 },
      )
      .finally(() => (deleteSettled = true));

    await tick();
    expect(deleteSettled).toBe(false); // blocked on the writer's lock
    release();

    await write;
    await expect(remove).rejects.toThrow('used by Book "Racer"');
    expect(await prisma.document.count({ where: { id: target.id } })).toBe(1);
  });

  it("delete first: the write waits for it, then finds no target", async () => {
    const target = await category();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const hasLock = new Promise<void>((resolve) => (locked = resolve));

    const remove = prisma.$transaction(
      async (tx) => {
        await assertNotReferenced(tx, target, configs);
        locked();
        await held;
        await tx.document.delete({ where: { id: target.id } });
      },
      { timeout: 10_000 },
    );
    await hasLock;

    let writeSettled = false;
    const write = prisma
      .$transaction(
        async (tx) => {
          await assertReferencesExist(
            tx,
            fields,
            { category: target.id },
            created.site,
          );
          await tx.document.create({
            data: {
              siteId: created.site,
              collection: books.slug,
              data: { name: "Late", category: target.id },
            },
          });
        },
        { timeout: 10_000 },
      )
      .finally(() => (writeSettled = true));

    await tick();
    expect(writeSettled).toBe(false); // blocked on the delete's lock
    release();

    await remove;
    await expect(write).rejects.toThrow(
      `category: no Category with id "${target.id}"`,
    );
  });
});
