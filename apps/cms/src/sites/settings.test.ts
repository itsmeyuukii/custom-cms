// docs/BLOCK_LIBRARIES_PLAN.md §2: a site's settings are declared as
// fields in its config and validated like a collection's data.

import { describe, expect, it } from "vitest";
import { defineSite } from "./define";
import { settingsFields, validateSiteSettings } from "./settings";

const site = defineSite({
  slug: "s",
  name: "S",
  collections: [],
  settings: [
    { name: "name", type: "text", required: true },
    { name: "email", type: "text" },
    {
      name: "socials",
      type: "array",
      fields: [
        { name: "label", type: "text", required: true },
        { name: "href", type: "text", format: "link-url", required: true },
      ],
    },
  ],
});

describe("validateSiteSettings", () => {
  it("accepts data matching the site's settings fields", () => {
    const data = {
      name: "Ada",
      socials: [{ label: "GitHub", href: "https://github.com/ada" }],
    };
    expect(validateSiteSettings(site, data)).toEqual({ ok: true, data });
  });

  it("lists every problem, by path", () => {
    expect(
      validateSiteSettings(site, {
        socials: [{ label: "Bad", href: "javascript:alert(1)" }],
      }),
    ).toEqual({
      ok: false,
      message: expect.stringMatching(/^name: .*; socials\.0\.href: /),
    });
  });

  // docs/SEO_PLAN.md §2: every site has SEO settings, declared or not.
  it("gives every site the SEO settings, after its own", () => {
    const bare = defineSite({ slug: "b", name: "B", collections: [] });
    const seo = ["seoTitleTemplate", "seoDefaultDesc", "seoDefaultImage"];
    expect(settingsFields(bare).map((field) => field.name)).toEqual(seo);
    expect(settingsFields(site).map((field) => field.name)).toEqual([
      "name",
      "email",
      "socials",
      ...seo,
    ]);
    const data = { seoTitleTemplate: "%s | B", seoDefaultDesc: "About B" };
    expect(validateSiteSettings(bare, data)).toEqual({ ok: true, data });
  });

  it("needs the title pattern to hold %s once", () => {
    const bare = defineSite({ slug: "b", name: "B", collections: [] });
    for (const seoTitleTemplate of ["B", "%s | %s"]) {
      expect(validateSiteSettings(bare, { seoTitleTemplate })).toEqual({
        ok: false,
        message: expect.stringMatching(/^seoTitleTemplate: .*%s/),
      });
    }
  });
});
