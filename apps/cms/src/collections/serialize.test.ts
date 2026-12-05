import type { Document, Prisma } from "@prisma/client";
import { describe, expect, expectTypeOf, it } from "vitest";
import { posts } from "./posts";
import { documentData, documentToJson } from "./serialize";
import type { CollectionData } from "./types";

function makeDocument(data: Prisma.JsonObject): Document {
  return {
    id: "doc_1",
    siteId: "site_1",
    collection: "posts",
    slug: "hello",
    status: "PUBLISHED",
    data,
    authorId: "user_1",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-02T00:00:00Z"),
  };
}

describe("documentData", () => {
  it("returns the stored data, typed from the collection config", () => {
    const data = documentData(
      posts,
      makeDocument({ title: "Hello", slug: "hello", body: "World" }),
    );

    expect(data).toEqual({ title: "Hello", slug: "hello", body: "World" });
    expectTypeOf(data).toEqualTypeOf<CollectionData<typeof posts>>();
    expectTypeOf(data.title).toEqualTypeOf<string>();
  });
});

describe("documentToJson", () => {
  it("flattens data alongside the document's own fields", () => {
    const json = documentToJson(
      posts,
      makeDocument({ title: "Hello", body: "World" }),
    );

    expect(json).toEqual({
      id: "doc_1",
      title: "Hello",
      body: "World",
      slug: "hello",
      status: "PUBLISHED",
      authorId: "user_1",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-02T00:00:00Z"),
    });
  });

  it("keeps the document's own fields when data has the same keys", () => {
    const json = documentToJson(
      posts,
      makeDocument({
        id: "spoofed",
        slug: "spoofed",
        status: "DRAFT",
        authorId: "spoofed",
        createdAt: "spoofed",
        updatedAt: "spoofed",
      }),
    );

    expect(json).toMatchObject({
      id: "doc_1",
      slug: "hello",
      status: "PUBLISHED",
      authorId: "user_1",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-02T00:00:00Z"),
    });
  });
});
