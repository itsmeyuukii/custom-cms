// docs/BLOCK_LIBRARIES_PLAN.md §2: a site's settings are declared as
// fields in its config and validated like a collection's data.

import { describe, expect, it } from "vitest";
import { defineSite } from "./define";
import { validateSiteSettings } from "./settings";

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

  it("refuses settings on a site that declares none", () => {
    const bare = defineSite({ slug: "b", name: "B", collections: [] });
    expect(validateSiteSettings(bare, {})).toEqual({
      ok: false,
      message: 'Site "b" has no settings',
    });
  });
});
