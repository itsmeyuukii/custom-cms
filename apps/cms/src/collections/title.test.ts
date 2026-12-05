import { describe, expect, it } from "vitest";
import { categories } from "./categories";
import { documentTitle } from "./title";
import { defineCollection } from "./types";

describe("documentTitle", () => {
  it("uses the titleField, then the slug, then the id", () => {
    const doc = { id: "d1", slug: "news", data: { name: "News" } };

    expect(documentTitle(categories, doc)).toBe("News");
    expect(documentTitle(categories, { ...doc, data: { name: " " } })).toBe(
      "news",
    );
    expect(
      documentTitle(defineCollection({ slug: "x", label: "X", fields: [] }), {
        ...doc,
        slug: null,
      }),
    ).toBe("d1");
  });
});
