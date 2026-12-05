// docs/RELATIONSHIPS_PLAN.md §1: config mistakes a type can't catch
// (a relationship to a collection that isn't registered, a titleField
// that isn't a text field) fail CI instead of every write.

import { describe, expect, it } from "vitest";
import { blockConfigs } from "@/components/blocks/configs";
import { defineBlock } from "@/components/blocks/define";
import { configProblems } from "./config-check";
import { collectionRegistry } from "./registry";
import { defineCollection } from "./types";

const authors = defineCollection({
  slug: "authors",
  label: "Author",
  titleField: "name",
  fields: [{ name: "name", type: "text", required: true }],
});

describe("configProblems", () => {
  it("accepts relationships to registered collections", () => {
    const books = defineCollection({
      slug: "books",
      label: "Book",
      fields: [
        { name: "author", type: "relationship", to: "authors" },
        { name: "coAuthors", type: "relationship", to: "authors", many: true },
      ],
    });

    expect(configProblems([authors, books], [])).toEqual([]);
  });

  it("reports a relationship to an unknown collection, at any depth", () => {
    const books = defineCollection({
      slug: "books",
      label: "Book",
      fields: [
        { name: "author", type: "relationship", to: "nope" },
        {
          name: "credits",
          type: "array",
          fields: [{ name: "person", type: "relationship", to: "people" }],
        },
      ],
    });
    const quote = defineBlock({
      key: "quote",
      name: "Quote",
      fields: [{ name: "by", type: "relationship", to: "writers" }],
    });

    expect(configProblems([authors, books], [quote])).toEqual([
      'Collection "books": author relates to unknown collection "nope"',
      'Collection "books": credits.person relates to unknown collection "people"',
      'Block "quote": by relates to unknown collection "writers"',
    ]);
  });

  it("reports a titleField that isn't one of its text fields", () => {
    const missing = defineCollection({
      slug: "a",
      label: "A",
      titleField: "name",
      fields: [{ name: "title", type: "text" }],
    });
    const notText = defineCollection({
      slug: "b",
      label: "B",
      titleField: "count",
      fields: [{ name: "count", type: "number" }],
    });

    expect(configProblems([missing, notText], [])).toEqual([
      'Collection "a": titleField "name" is not a text field',
      'Collection "b": titleField "count" is not a text field',
    ]);
  });

  // docs/MULTI_SITE_PLAN.md §1: the API's static `pages` and `sites`
  // folders would shadow a collection of that name.
  it.each(["pages", "sites"])("reports a collection slugged %s", (slug) => {
    const config = defineCollection({ slug, label: "X", fields: [] });
    expect(configProblems([config], [])).toEqual([
      `Collection "${slug}": "${slug}" is reserved by the API's routes`,
    ]);
  });

  it("finds nothing wrong with the real collections and blocks", () => {
    expect(
      configProblems(
        Object.values(collectionRegistry),
        Object.values(blockConfigs),
      ),
    ).toEqual([]);
  });
});
