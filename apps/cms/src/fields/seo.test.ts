// docs/SEO_PLAN.md §1: one set of SEO fields, the same names on pages and
// on collections that show as pages of their own (posts).

import { describe, expect, it } from "vitest";
import { posts } from "@/collections/posts";
import { pageFields } from "@/sites/page-fields";
import { seoFields } from "./seo";
import { fieldsToZod } from "./validation";

const names = ["seoTitle", "seoDesc", "seoImage", "noindex", "canonical"];

describe("seoFields", () => {
  it("are five fields on the SEO tab", () => {
    expect(seoFields.map((field) => field.name)).toEqual(names);
    expect(seoFields.every((field) => field.admin?.tab === "SEO")).toBe(true);
  });

  it("end the page form and the post form", () => {
    expect(
      pageFields([])
        .slice(-5)
        .map((field) => field.name),
    ).toEqual(names);
    expect(posts.fields.slice(-5).map((field) => field.name)).toEqual(names);
  });

  it("are all optional", () => {
    expect(fieldsToZod(seoFields).safeParse({}).success).toBe(true);
  });

  it("only take an http(s) canonical URL", () => {
    const schema = fieldsToZod(seoFields);
    expect(
      schema.safeParse({ canonical: "https://example.dev/post" }).success,
    ).toBe(true);
    expect(schema.safeParse({ canonical: "javascript:alert(1)" }).success).toBe(
      false,
    );
  });
});
