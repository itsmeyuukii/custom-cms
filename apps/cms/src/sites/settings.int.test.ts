// docs/BLOCK_LIBRARIES_PLAN.md §2: settings are stored on the Site row,
// validated on write, and a first write creates the row.

import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { deleteSites, uniqueSiteSlug } from "@/test/site-fixtures";
import { defineSite } from "./define";
import { readSiteSettings, saveSiteSettings } from "./settings";

const slug = uniqueSiteSlug();
const sites = {
  [slug]: defineSite({
    slug,
    name: "Settings test",
    collections: [],
    settings: [
      { name: "name", type: "text", required: true },
      { name: "email", type: "text" },
    ],
  }),
};

afterAll(async () => {
  const row = await prisma.site.findUnique({ where: { slug } });
  if (row) await deleteSites([row.id]);
});

describe("site settings", () => {
  it("reads null before anything is saved, without creating the row", async () => {
    expect(await readSiteSettings(slug)).toBeNull();
    expect(await prisma.site.count({ where: { slug } })).toBe(0);
  });

  it("saves valid settings, creating the row, and reads them back", async () => {
    await saveSiteSettings(
      slug,
      { name: "Ada", email: "ada@example.dev" },
      {
        sites,
      },
    );
    expect(await readSiteSettings(slug)).toEqual({
      name: "Ada",
      email: "ada@example.dev",
    });
  });

  it("refuses invalid settings and keeps what was stored", async () => {
    await expect(
      saveSiteSettings(slug, { email: "x" }, { sites }),
    ).rejects.toThrow(/^Invalid settings: name: /);
    expect((await readSiteSettings(slug))?.name).toBe("Ada");
  });

  // docs/SEO_PLAN.md §2: the default share image is an upload, checked.
  it("refuses a default share image that doesn't exist", async () => {
    await expect(
      saveSiteSettings(
        slug,
        { name: "Ada", seoDefaultImage: "gone-image" },
        { sites },
      ),
    ).rejects.toThrow('seoDefaultImage: no Media with id "gone-image"');
    expect(await readSiteSettings(slug)).not.toHaveProperty("seoDefaultImage");
  });

  it("refuses an unknown site", async () => {
    await expect(
      saveSiteSettings("nope", { name: "x" }, { sites }),
    ).rejects.toThrow('Unknown site: "nope"');
  });
});
