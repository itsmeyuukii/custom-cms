// Type-level tests (docs/TYPED_CONFIG_PLAN.md §1): `expectTypeOf` is
// checked by `npm run typecheck`, which covers test files. At runtime
// these only confirm the helpers exist.

import { describe, expectTypeOf, it } from "vitest";
import type { DataOf } from "./infer";
import { cardGrid } from "@custom-cms/blocks-core";
import type { BlockKey, BlockProps } from "@/components/blocks/configs";
import { hero } from "@custom-cms/blocks-core";
import type { Field } from "./types";

/** Infers like defineCollection does: a `const` type parameter, no `as const`. */
function dataOf<const Fs extends readonly Field[]>(fields: Fs): DataOf<Fs> {
  // Only the type matters; the value is never read.
  return fields as unknown as DataOf<Fs>;
}

describe("DataOf", () => {
  it("makes required fields required keys and the rest optional", () => {
    const data = dataOf([
      { name: "title", type: "text", required: true },
      { name: "excerpt", type: "textarea" },
    ]);

    expectTypeOf(data).toEqualTypeOf<{
      title: string;
      excerpt?: string;
    }>();
  });

  it("maps each field type to its value type", () => {
    const data = dataOf([
      { name: "body", type: "richText", required: true },
      { name: "count", type: "number", required: true },
      { name: "featured", type: "boolean", required: true },
      { name: "publishedAt", type: "date", required: true },
      { name: "author", type: "relationship", to: "users", required: true },
      { name: "cover", type: "upload", required: true },
    ]);

    expectTypeOf(data).toEqualTypeOf<{
      body: string;
      count: number;
      featured: boolean;
      publishedAt: string;
      author: string;
      cover: string;
    }>();
  });

  it("narrows select values, and `many` makes a field a list", () => {
    const data = dataOf([
      {
        name: "tone",
        type: "select",
        required: true,
        options: [
          { label: "Light", value: "light" },
          { label: "Dark", value: "dark" },
        ],
      },
      {
        name: "tags",
        type: "select",
        many: true,
        options: [{ label: "News", value: "news" }],
      },
      { name: "related", type: "relationship", to: "posts", many: true },
    ]);

    expectTypeOf(data).toEqualTypeOf<{
      tone: "light" | "dark";
      tags?: "news"[];
      related?: string[];
    }>();
  });

  it("types array fields from their sub-fields", () => {
    const data = dataOf([
      {
        name: "links",
        type: "array",
        required: true,
        fields: [
          { name: "label", type: "text", required: true },
          { name: "href", type: "text", format: "link-url" },
        ],
      },
    ]);

    expectTypeOf(data).toEqualTypeOf<{
      links: { label: string; href?: string }[];
    }>();
  });

  it("types blocks fields as a union of the allowed blocks and their props", () => {
    const data = dataOf([
      { name: "intro", type: "blocks", required: true, allow: ["hero"] },
      { name: "content", type: "blocks" },
    ]);

    type Hero = { component: "hero"; data: BlockProps<typeof hero> };
    type CardGrid = {
      component: "card-grid";
      data: BlockProps<typeof cardGrid>;
    };
    expectTypeOf(data.intro).toEqualTypeOf<Hero[]>();
    // No allow list: every registered block, each with its own props.
    type Item = NonNullable<typeof data.content>[number];
    expectTypeOf<Item["component"]>().toEqualTypeOf<BlockKey>();
    expectTypeOf<
      Extract<Item, { component: "card-grid" }>
    >().toEqualTypeOf<CardGrid>();
  });
});
