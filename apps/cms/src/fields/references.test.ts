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
      { to: "categories", id: "c1", path: "category" },
      { to: "tags", id: "t1", path: "tags.0" },
      { to: "tags", id: "t2", path: "tags.1" },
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
      { to: "people", id: "p1", path: "credits.0.person" },
      { to: "authors", id: "a1", path: "content.0.data.by" },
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
    expect(referencePaths(fields, "authors", blocks)).toEqual([
      {
        many: false,
        path: [{ key: "credits" }, { item: true }, { key: "person" }],
      },
      {
        many: false,
        path: [{ key: "content" }, { block: "quote" }, { key: "by" }],
      },
    ]);
    expect(referencePaths(fields, "tags", blocks)).toEqual([
      { many: true, path: [{ key: "tags" }] },
    ]);
    expect(referencePaths(fields, "nothing", blocks)).toEqual([]);
  });

  it("respects a blocks field's allow list", () => {
    expect(
      referencePaths(
        [{ name: "content", type: "blocks", allow: ["hero"] }],
        "authors",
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
