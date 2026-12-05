// docs/RELATIONSHIPS_PLAN.md §2: the ids a piece of data references,
// found from its fields at any depth, with the path each one sits at.

import { describe, expect, it } from "vitest";
import { defineBlock } from "@/components/blocks/define";
import {
  collectReferences,
  containmentPattern,
  referencePaths,
} from "./references";
import type { Field } from "./types";

const quote = defineBlock({
  key: "quote",
  name: "Quote",
  fields: [
    { name: "text", type: "text" },
    { name: "by", type: "relationship", to: "authors" },
  ],
});
const blocks = { quote };

const doc = (collection: string) => ({ kind: "document" as const, collection });
const media = { kind: "media" as const };

// docs/UPLOAD_REFERENCES_PLAN.md §1: an upload field references a Media
// row, through the same code as relationships.
const gallery = defineBlock({
  key: "gallery",
  name: "Gallery",
  fields: [{ name: "image", type: "upload" }],
});
const withGallery = { quote, gallery };

describe("collectReferences", () => {
  it("finds single and many relationships", () => {
    const fields: Field[] = [
      { name: "title", type: "text" },
      { name: "category", type: "relationship", to: "categories" },
      { name: "tags", type: "relationship", to: "tags", many: true },
    ];

    expect(
      collectReferences(
        fields,
        { title: "x", category: "c1", tags: ["t1", "t2"] },
        blocks,
      ),
    ).toEqual([
      { target: doc("categories"), id: "c1", path: "category" },
      { target: doc("tags"), id: "t1", path: "tags.0" },
      { target: doc("tags"), id: "t2", path: "tags.1" },
    ]);
  });

  it("finds relationships inside array items and blocks", () => {
    const fields: Field[] = [
      {
        name: "credits",
        type: "array",
        fields: [{ name: "person", type: "relationship", to: "people" }],
      },
      { name: "content", type: "blocks" },
    ];

    expect(
      collectReferences(
        fields,
        {
          credits: [{ person: "p1" }, {}],
          content: [
            { component: "quote", data: { text: "Hi", by: "a1" } },
            { component: "unknown", data: { by: "zz" } },
          ],
        },
        blocks,
      ),
    ).toEqual([
      { target: doc("people"), id: "p1", path: "credits.0.person" },
      { target: doc("authors"), id: "a1", path: "content.0.data.by" },
    ]);
  });

  it("skips missing and malformed values (validation reports those)", () => {
    const fields: Field[] = [
      { name: "category", type: "relationship", to: "categories" },
      { name: "tags", type: "relationship", to: "tags", many: true },
      {
        name: "credits",
        type: "array",
        fields: [{ name: "person", type: "relationship", to: "people" }],
      },
    ];

    expect(collectReferences(fields, {}, blocks)).toEqual([]);
    expect(
      collectReferences(
        fields,
        { category: 1, tags: "t1", credits: "x" },
        blocks,
      ),
    ).toEqual([]);
    expect(collectReferences(fields, null, blocks)).toEqual([]);
  });

  it("finds uploads, as Media references, at any depth", () => {
    const fields: Field[] = [
      { name: "cover", type: "upload" },
      {
        name: "rows",
        type: "array",
        fields: [{ name: "image", type: "upload" }],
      },
      { name: "content", type: "blocks" },
      { name: "category", type: "relationship", to: "categories" },
    ];

    expect(
      collectReferences(
        fields,
        {
          cover: "m1",
          rows: [{ image: "m2" }, { image: 3 }],
          content: [{ component: "gallery", data: { image: "m3" } }],
          category: "c1",
        },
        withGallery,
      ),
    ).toEqual([
      { target: media, id: "m1", path: "cover" },
      { target: media, id: "m2", path: "rows.0.image" },
      { target: media, id: "m3", path: "content.0.data.image" },
      { target: doc("categories"), id: "c1", path: "category" },
    ]);
  });

  it("uses the real block configs by default", () => {
    expect(
      collectReferences([{ name: "content", type: "blocks" }], {
        content: [{ component: "hero", data: { heading: "Hi" } }],
      }),
    ).toEqual([]);
  });
});

// Phase 3: where a collection's or block's data can hold a reference to
// a given collection, as JSONB containment patterns for `data @> ...`.
describe("referencePaths", () => {
  const fields: Field[] = [
    { name: "title", type: "text" },
    { name: "category", type: "relationship", to: "categories" },
    { name: "tags", type: "relationship", to: "tags", many: true },
    {
      name: "credits",
      type: "array",
      fields: [{ name: "person", type: "relationship", to: "authors" }],
    },
    { name: "content", type: "blocks" },
  ];

  it("lists every relationship to a collection, at any depth", () => {
    expect(referencePaths(fields, doc("authors"), blocks)).toEqual([
      {
        many: false,
        path: [{ key: "credits" }, { item: true }, { key: "person" }],
      },
      {
        many: false,
        path: [{ key: "content" }, { block: "quote" }, { key: "by" }],
      },
    ]);
    expect(referencePaths(fields, doc("tags"), blocks)).toEqual([
      { many: true, path: [{ key: "tags" }] },
    ]);
    expect(referencePaths(fields, doc("nothing"), blocks)).toEqual([]);
  });

  it("lists every upload when the target is Media", () => {
    const withUploads: Field[] = [
      ...fields,
      { name: "cover", type: "upload" },
      {
        name: "rows",
        type: "array",
        fields: [{ name: "image", type: "upload" }],
      },
    ];

    expect(referencePaths(withUploads, media, withGallery)).toEqual([
      {
        many: false,
        path: [{ key: "content" }, { block: "gallery" }, { key: "image" }],
      },
      { many: false, path: [{ key: "cover" }] },
      {
        many: false,
        path: [{ key: "rows" }, { item: true }, { key: "image" }],
      },
    ]);
    // A collection target never matches an upload, nor Media a relationship.
    expect(
      referencePaths([{ name: "cover", type: "upload" }], doc("media")),
    ).toEqual([]);
  });

  it("respects a blocks field's allow list", () => {
    expect(
      referencePaths(
        [{ name: "content", type: "blocks", allow: ["hero"] }],
        doc("authors"),
        blocks,
      ),
    ).toEqual([]);
  });
});

describe("containmentPattern", () => {
  it("builds the JSON a document containing the id must contain", () => {
    expect(
      containmentPattern({ many: false, path: [{ key: "category" }] }, "c1"),
    ).toEqual({ category: "c1" });
    expect(
      containmentPattern({ many: true, path: [{ key: "tags" }] }, "t1"),
    ).toEqual({ tags: ["t1"] });
    expect(
      containmentPattern(
        {
          many: false,
          path: [{ key: "credits" }, { item: true }, { key: "person" }],
        },
        "p1",
      ),
    ).toEqual({ credits: [{ person: "p1" }] });
    expect(
      containmentPattern(
        {
          many: false,
          path: [{ key: "content" }, { block: "quote" }, { key: "by" }],
        },
        "a1",
      ),
    ).toEqual({ content: [{ component: "quote", data: { by: "a1" } }] });
  });
});
