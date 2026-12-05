// docs/RELATIONSHIPS_PLAN.md §5: the public list filters by a
// relationship with JSONB containment, and populate swaps ids for the
// related documents without ever showing what their own endpoint
// wouldn't (unpublished, or a collection the caller can't read).

import { randomUUID } from "node:crypto";
import type { Document, Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { listDocuments, populateDocuments } from "./find";
import { documentToJson } from "./serialize";
import { defineCollection } from "./types";

// access.ts imports the NextAuth config; read access never needs a session.
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const tag = randomUUID().slice(0, 8);

const shelves = defineCollection({
  slug: `test-shelves-${tag}`,
  label: "Shelf",
  access: { read: "public" },
  fields: [
    { name: "name", type: "text" },
    { name: "parent", type: "relationship", to: `test-shelves-${tag}` },
  ],
});
const secrets = defineCollection({
  slug: `test-secrets-${tag}`,
  label: "Secret",
  access: { read: [`test-nobody-${tag}:read`] },
  fields: [{ name: "name", type: "text" }],
});
const books = defineCollection({
  slug: `test-books-${tag}`,
  label: "Book",
  access: { read: "public" },
  fields: [
    { name: "title", type: "text" },
    { name: "shelf", type: "relationship", to: shelves.slug },
    { name: "tags", type: "relationship", to: shelves.slug, many: true },
    { name: "secret", type: "relationship", to: secrets.slug },
    { name: "cover", type: "upload" },
  ],
});
const collections = {
  [shelves.slug]: shelves,
  [secrets.slug]: secrets,
  [books.slug]: books,
};

const created: string[] = [];
let clock = Date.UTC(2020, 0, 1);
const doc: Record<string, Document> = {};

async function create(
  key: string,
  collection: string,
  status: "DRAFT" | "PUBLISHED",
  data: object,
) {
  const document = await prisma.document.create({
    data: {
      collection,
      slug: `${key}-${tag}`,
      status,
      data,
      // Distinct, increasing times: "newest first" can't tie.
      updatedAt: new Date((clock += 1000)),
    },
  });
  created.push(document.id);
  doc[key] = document;
}

const ids = (documents: Document[]) => documents.map((d) => d.id).sort();

beforeAll(async () => {
  await create("draftShelf", shelves.slug, "DRAFT", { name: "Draft" });
  await create("shelf", shelves.slug, "PUBLISHED", {
    name: "Shelf",
    parent: doc.draftShelf.id,
  });
  await create("secret", secrets.slug, "PUBLISHED", { name: "Hidden" });
  await create("b1", books.slug, "PUBLISHED", {
    title: "One",
    shelf: doc.shelf.id,
    tags: [doc.draftShelf.id, doc.shelf.id],
  });
  await create("b2", books.slug, "PUBLISHED", {
    title: "Two",
    shelf: doc.draftShelf.id,
  });
  await create("b3", books.slug, "DRAFT", {
    title: "Three",
    shelf: doc.shelf.id,
  });
  await create("b4", books.slug, "PUBLISHED", {
    title: "Four",
    secret: doc.secret.id,
    shelf: "gone",
  });
});

afterAll(async () => {
  await prisma.document.deleteMany({ where: { id: { in: created } } });
});

describe("listDocuments", () => {
  it("lists published documents, newest first, with the total", async () => {
    const all = await listDocuments(books, {
      page: 1,
      pageSize: 10,
      where: {},
    });
    expect(all.total).toBe(3);
    expect(all.documents.map((d) => d.id)).toEqual([
      doc.b4.id,
      doc.b2.id,
      doc.b1.id,
    ]);

    const second = await listDocuments(books, {
      page: 2,
      pageSize: 2,
      where: {},
    });
    expect(second).toEqual({ documents: [doc.b1], total: 3 });
  });

  it("filters by a relationship, published only", async () => {
    const result = await listDocuments(books, {
      page: 1,
      pageSize: 10,
      where: { shelf: [doc.shelf.id] },
    });
    expect(result.total).toBe(1);
    expect(ids(result.documents)).toEqual([doc.b1.id]);
  });

  it("matches a many field holding every given id, ANDed with others", async () => {
    const tags = (where: Record<string, string[]>) =>
      listDocuments(books, { page: 1, pageSize: 10, where }).then((r) =>
        ids(r.documents),
      );

    expect(await tags({ tags: [doc.draftShelf.id] })).toEqual([doc.b1.id]);
    expect(await tags({ tags: [doc.draftShelf.id, doc.shelf.id] })).toEqual([
      doc.b1.id,
    ]);
    expect(await tags({ tags: [doc.shelf.id], shelf: [doc.shelf.id] })).toEqual(
      [doc.b1.id],
    );
    expect(
      await tags({ tags: [doc.shelf.id], shelf: [doc.draftShelf.id] }),
    ).toEqual([]);
  });
});

describe("populateDocuments", () => {
  const populate = (documents: Document[], fields: string[]) =>
    populateDocuments(undefined, books, documents, fields, { collections });

  it("returns a published target, and null for a draft or missing one", async () => {
    const [b1, b2, b4] = await populate([doc.b1, doc.b2, doc.b4], ["shelf"]);

    expect(b1.shelf).toEqual(documentToJson(shelves, doc.shelf));
    expect(b2.shelf).toBeNull();
    expect(b4.shelf).toBeNull();
  });

  it("keeps a many field's published targets, in stored order", async () => {
    const [b1] = await populate([doc.b1], ["tags"]);

    expect(b1.tags).toEqual([documentToJson(shelves, doc.shelf)]);
  });

  it("is one level deep: a populated document keeps its own ids", async () => {
    const [b1] = await populate([doc.b1], ["shelf"]);

    expect((b1.shelf as Record<string, unknown>).parent).toBe(
      doc.draftShelf.id,
    );
  });

  it("returns null for a target in a collection the caller can't read", async () => {
    const [b4] = await populate([doc.b4], ["secret"]);

    expect(b4.secret).toBeNull();
  });

  it("leaves fields it wasn't asked to populate as ids", async () => {
    const [b1] = await populate([doc.b1], ["tags"]);

    expect(b1).toMatchObject({
      id: doc.b1.id,
      title: "One",
      shelf: doc.shelf.id,
    });
  });
});

// docs/UPLOAD_REFERENCES_PLAN.md §5: an upload populates as the image's
// public fields, with no status check (the file is public already).
describe("populateDocuments with uploads", () => {
  let user = "";
  let image: Awaited<ReturnType<typeof prisma.media.create>>;

  beforeAll(async () => {
    user = (
      await prisma.user.create({ data: { email: `find-${tag}@test.invalid` } })
    ).id;
    image = await prisma.media.create({
      data: {
        filename: "cover.png",
        url: `https://example.invalid/${tag}.png`,
        mimeType: "image/png",
        size: 123,
        alt: "A cover",
        uploaderId: user,
      },
    });
  });

  afterAll(async () => {
    await prisma.media.deleteMany({ where: { uploaderId: user } });
    await prisma.user.deleteMany({ where: { id: user } });
  });

  // Populating reads the documents it's given, so these needn't be stored.
  const withCover = (document: Document, cover: string): Document => ({
    ...document,
    data: { ...(document.data as Prisma.JsonObject), cover },
  });

  it("returns the image's public fields, and null for a missing one", async () => {
    const [b1, b2] = await populateDocuments(
      undefined,
      books,
      [withCover(doc.b1, image.id), withCover(doc.b2, "gone")],
      ["cover"],
      { collections },
    );

    expect(b1.cover).toEqual({
      id: image.id,
      url: image.url,
      alt: "A cover",
      filename: "cover.png",
      mimeType: "image/png",
      size: 123,
    });
    expect(b2.cover).toBeNull();
  });

  it("populates uploads and relationships together", async () => {
    const [b1] = await populateDocuments(
      undefined,
      books,
      [withCover(doc.b1, image.id)],
      ["cover", "shelf"],
      { collections },
    );

    expect(b1.cover).toMatchObject({ id: image.id });
    expect(b1.shelf).toEqual(documentToJson(shelves, doc.shelf));
  });

  it("leaves an upload it wasn't asked to populate as its id", async () => {
    const [b1] = await populateDocuments(
      undefined,
      books,
      [withCover(doc.b1, image.id)],
      ["shelf"],
      { collections },
    );

    expect(b1.cover).toBe(image.id);
  });
});
