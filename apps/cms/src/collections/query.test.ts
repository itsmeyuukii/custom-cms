// docs/RELATIONSHIPS_PLAN.md §5: `where[<field>]` and `populate` on the
// public collection API take top-level relationship fields only.

import { describe, expect, it } from "vitest";
import { parseListQuery, parsePopulate, wherePattern } from "./query";
import { defineCollection } from "./types";

const books = defineCollection({
  slug: "books",
  label: "Book",
  fields: [
    { name: "title", type: "text" },
    { name: "published", type: "date" },
    { name: "shelf", type: "relationship", to: "shelves" },
    { name: "tags", type: "relationship", to: "tags", many: true },
    { name: "cover", type: "upload" },
    {
      name: "rows",
      type: "array",
      fields: [{ name: "shelf", type: "relationship", to: "shelves" }],
    },
  ],
});

const parse = (query: string) =>
  parseListQuery(books, new URLSearchParams(query));

describe("parseListQuery", () => {
  it("has no filter or populate by default", () => {
    expect(parse("")).toEqual({
      ok: true,
      query: { page: 1, pageSize: 10, where: {}, populate: [], sort: null },
    });
  });

  it("reads where filters, several values for a many field", () => {
    expect(parse("where[shelf]=s1&where[tags]=t1&where[tags]=t2")).toEqual({
      ok: true,
      query: {
        page: 1,
        pageSize: 10,
        where: { shelf: ["s1"], tags: ["t1", "t2"] },
        populate: [],
        sort: null,
      },
    });
  });

  it.each([
    // Filtering by an upload isn't offered (UPLOAD_REFERENCES_PLAN §5).
    ["where[cover]=x", 'Can\'t filter by "cover": not a relationship field'],
    ["where[title]=x", 'Can\'t filter by "title": not a relationship field'],
    ["where[nope]=x", 'Can\'t filter by "nope": not a relationship field'],
    [
      "where[rows.shelf]=x",
      'Can\'t filter by "rows.shelf": not a relationship field',
    ],
    ["where[shelf]=", '"where[shelf]" needs an id'],
    ["where[shelf]=a&where[shelf]=b", '"where[shelf]" takes one id'],
    ["where=x", '"where" needs a field: where[<field>]=<id>'],
  ])("refuses %s", (query, message) => {
    expect(parse(query)).toEqual({
      ok: false,
      code: "INVALID_FILTER",
      message,
    });
  });

  it("refuses bad pagination", () => {
    expect(parse("page=abc")).toEqual({
      ok: false,
      code: "INVALID_PAGINATION",
      message: '"page" must be a whole number of 1 or more',
    });
  });

  it("reads populate, comma-separated or repeated, once each", () => {
    expect(parse("populate=shelf,tags&populate=shelf")).toMatchObject({
      ok: true,
      query: { populate: ["shelf", "tags"] },
    });
  });
});

describe("parsePopulate", () => {
  it.each([
    [
      "populate=title",
      'Can\'t populate "title": not a relationship or upload field',
    ],
    [
      "populate=shelf,rows",
      'Can\'t populate "rows": not a relationship or upload field',
    ],
  ])("refuses %s", (query, message) => {
    expect(parsePopulate(books, new URLSearchParams(query))).toEqual({
      ok: false,
      code: "INVALID_POPULATE",
      message,
    });
  });

  // docs/UPLOAD_REFERENCES_PLAN.md §5: upload fields can be populated too.
  it("takes upload fields, mixed with relationships", () => {
    expect(
      parsePopulate(books, new URLSearchParams("populate=cover,shelf")),
    ).toEqual({ ok: true, populate: ["cover", "shelf"] });
  });

  it("ignores empty entries", () => {
    expect(
      parsePopulate(books, new URLSearchParams("populate=,shelf,")),
    ).toEqual({ ok: true, populate: ["shelf"] });
  });
});

describe("wherePattern", () => {
  it("builds one containment pattern for every filter", () => {
    expect(wherePattern(books, { shelf: ["s1"], tags: ["t1", "t2"] })).toEqual({
      shelf: "s1",
      tags: ["t1", "t2"],
    });
  });
});

// docs/BLOG_PLAN.md §1: newest-published first, as an API option.
describe("parseListQuery sort", () => {
  const sort = (query: string) => {
    const result = parse(query);
    return result.ok ? result.query.sort : result;
  };

  it("takes a date field or a timestamp, - for descending", () => {
    expect(sort("sort=-published")).toEqual({ field: "published", desc: true });
    expect(sort("sort=published")).toEqual({ field: "published", desc: false });
    expect(sort("sort=-updatedAt")).toEqual({ field: "updatedAt", desc: true });
    expect(sort("sort=createdAt")).toEqual({ field: "createdAt", desc: false });
  });

  it("refuses anything else", () => {
    for (const query of [
      "sort=title",
      "sort=nope",
      "sort=--published",
      "sort=",
      "sort=-",
    ]) {
      expect(sort(query)).toEqual({
        ok: false,
        code: "INVALID_SORT",
        message: expect.stringContaining("sort"),
      });
    }
  });
});
