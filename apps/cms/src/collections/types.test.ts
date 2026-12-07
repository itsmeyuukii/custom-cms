// docs/TYPED_CONFIG_PLAN.md §2: a collection's data type comes from its
// config, with no generate step. Type assertions are checked by
// `npm run typecheck`.

import { describe, expect, expectTypeOf, it } from "vitest";
import { categories } from "./categories";
import { posts } from "./posts";
import { defineCollection, type CollectionData } from "./types";

describe("defineCollection", () => {
  it("returns the config unchanged", () => {
    const config = { slug: "x", label: "X", fields: [] };

    expect(defineCollection(config)).toBe(config);
  });

  it("keeps the literal config, so field names and rules survive", () => {
    const notes = defineCollection({
      slug: "notes",
      label: "Note",
      fields: [{ name: "text", type: "text", required: true }],
    });

    expectTypeOf(notes.fields[0].name).toEqualTypeOf<"text">();
    expectTypeOf<CollectionData<typeof notes>>().toEqualTypeOf<{
      text: string;
    }>();
  });
});

describe("posts", () => {
  it("has its data type inferred from its fields", () => {
    expectTypeOf<CollectionData<typeof posts>>().toEqualTypeOf<{
      title: string;
      slug: string;
      body: string;
      excerpt?: string;
      publishedAt?: string;
      category?: string;
      // A Media id (docs/UPLOAD_REFERENCES_PLAN.md).
      cover?: string;
      // docs/SEO_PLAN.md §1.
      seoTitle?: string;
      seoDesc?: string;
      seoImage?: string;
      noindex?: boolean;
      canonical?: string;
    }>();
  });
});

describe("categories", () => {
  it("has its data type inferred from its fields", () => {
    expectTypeOf<CollectionData<typeof categories>>().toEqualTypeOf<{
      name: string;
      slug: string;
      description?: string;
    }>();
  });
});
