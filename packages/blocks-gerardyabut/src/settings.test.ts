// docs/BLOCK_LIBRARIES_PLAN.md §2, §6: the portfolio's site settings are
// declared here, so the CMS (which stores them) and the frontend (which
// renders the nav and footer from them) share one shape.

import { describe, expect, expectTypeOf, it } from "vitest";
import { gerardyabutSettings, type SiteSettings } from "./index";

describe("gerardyabut settings", () => {
  it("declares the nav and footer details", () => {
    expect(gerardyabutSettings.map((f) => f.name)).toEqual([
      "name",
      "role",
      "location",
      "email",
      "navLinks",
      "socials",
    ]);
  });

  it("checks every link like any link field", () => {
    for (const field of gerardyabutSettings) {
      if (field.type !== "array") continue;
      const href = field.fields.find((f) => f.name === "href");
      expect(href).toMatchObject({ format: "link-url", required: true });
    }
  });

  it("types the stored settings", () => {
    type Link = { label: string; href: string };
    expectTypeOf<SiteSettings>().toEqualTypeOf<{
      name: string;
      role?: string;
      location?: string;
      email?: string;
      navLinks?: Link[];
      socials?: Link[];
    }>();
  });
});
