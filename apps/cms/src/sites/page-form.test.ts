// docs/ADMIN_UI_PLAN.md §6: a page is saved as one form. Its blocks
// arrive as one JSON value; each keeps its id (so it stays the same row)
// and its hidden flag.

import { describe, expect, it } from "vitest";
import { UserError } from "@/lib/form-errors";
import { parsePageForm } from "./page-form";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("parsePageForm", () => {
  it("reads the page's fields and its blocks in order", () => {
    expect(
      parsePageForm(
        form({
          title: " Home ",
          slug: "home",
          seoTitle: "",
          seoDesc: "About me",
          blocks: JSON.stringify([
            { id: "b1", component: "hero", data: { heading: "Hi" } },
            { component: "hero", data: {}, hidden: true },
          ]),
        }),
      ),
    ).toEqual({
      title: "Home",
      slug: "home",
      seoTitle: null,
      seoDesc: "About me",
      seoImage: null,
      noindex: false,
      canonical: null,
      blocks: [
        { id: "b1", component: "hero", data: { heading: "Hi" }, hidden: false },
        { id: undefined, component: "hero", data: {}, hidden: true },
      ],
    });
  });

  // docs/SEO_PLAN.md §1.
  it("reads the share image, noindex and canonical URL", () => {
    expect(
      parsePageForm(
        form({
          title: "A",
          slug: "a",
          seoImage: " media-1 ",
          noindex: "on",
          canonical: "https://example.dev/a",
        }),
      ),
    ).toMatchObject({
      seoImage: "media-1",
      noindex: true,
      canonical: "https://example.dev/a",
    });
  });

  it("has no blocks when the field is empty", () => {
    expect(parsePageForm(form({ title: "A", slug: "a" })).blocks).toEqual([]);
  });

  it("needs a title and slug", () => {
    expect(() => parsePageForm(form({ title: "", slug: "a" }))).toThrow(
      UserError,
    );
  });

  it("refuses blocks that aren't a list of blocks", () => {
    for (const blocks of [
      "{",
      "{}",
      '[{"data":{}}]',
      '[{"component":"x","data":1}]',
    ]) {
      expect(() =>
        parsePageForm(form({ title: "A", slug: "a", blocks })),
      ).toThrow(UserError);
    }
  });
});
