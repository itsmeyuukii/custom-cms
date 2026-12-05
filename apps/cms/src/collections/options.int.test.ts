// docs/RELATIONSHIPS_PLAN.md §4: the picker's choices are the target
// collection's documents, drafts included, named by their titleField.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { relationshipOptions } from "./options";
import { defineCollection } from "./types";

const tag = randomUUID().slice(0, 8);

const shelves = defineCollection({
  slug: `test-shelves-${tag}`,
  label: "Shelf",
  slugField: "slug",
  titleField: "name",
  fields: [
    { name: "name", type: "text" },
    { name: "slug", type: "text" },
  ],
});
const collections = { [shelves.slug]: shelves };

const created: string[] = [];
const ids: Record<string, string> = {};

async function shelf(key: string, name: string | null, status = "DRAFT") {
  const document = await prisma.document.create({
    data: {
      collection: shelves.slug,
      slug: `${key}-${tag}`,
      status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
      data: name === null ? {} : { name },
    },
  });
  created.push(document.id);
  ids[key] = document.id;
}

beforeAll(async () => {
  await shelf("c", "Cookery", "PUBLISHED");
  await shelf("a", "Art");
  await shelf("b", null, "ARCHIVED"); // no name: named by its slug
});

afterAll(async () => {
  await prisma.document.deleteMany({ where: { id: { in: created } } });
});

describe("relationshipOptions", () => {
  it("lists each relationship field's targets by title, any status", async () => {
    const options = await relationshipOptions(
      [
        { name: "title", type: "text" },
        { name: "shelf", type: "relationship", to: shelves.slug },
        {
          name: "more",
          type: "relationship",
          to: shelves.slug,
          many: true,
        },
      ],
      {},
      { collections },
    );

    const expected = [
      { id: ids.a, title: "Art", status: "DRAFT" },
      { id: ids.b, title: `b-${tag}`, status: "ARCHIVED" },
      { id: ids.c, title: "Cookery", status: "PUBLISHED" },
    ];
    expect(Object.keys(options).sort()).toEqual(["more", "shelf"]);
    expect(options.shelf).toEqual(expected);
    expect(options.more).toEqual(expected);
  });

  it("stops at the limit but keeps the stored targets", async () => {
    const options = await relationshipOptions(
      [
        { name: "shelf", type: "relationship", to: shelves.slug },
        {
          name: "more",
          type: "relationship",
          to: shelves.slug,
          many: true,
        },
      ],
      { shelf: ids.c, more: [ids.b, "gone"] },
      { collections, limit: 1 },
    );

    // One query per target collection, so both fields share its list:
    // the first by title (Art), then the stored ones. "gone" isn't a
    // document, so the picker shows it as missing.
    const titles = ["Art", `b-${tag}`, "Cookery"];
    expect(options.shelf.map((option) => option.title)).toEqual(titles);
    expect(options.more.map((option) => option.title)).toEqual(titles);
  });

  it("skips relationships nested in array fields", async () => {
    const options = await relationshipOptions(
      [
        {
          name: "rows",
          type: "array",
          fields: [{ name: "shelf", type: "relationship", to: shelves.slug }],
        },
      ],
      {},
      { collections },
    );

    expect(options).toEqual({});
  });
});
