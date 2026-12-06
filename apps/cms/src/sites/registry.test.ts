// docs/MULTI_SITE_PLAN.md §3: a create action resolves its bound site
// slug through the registry, and refuses a collection the site doesn't
// have.

import { describe, expect, it } from "vitest";
import { defineCollection } from "@/collections/types";
import { blockConfigs } from "@/components/blocks/configs";
import { defineSite } from "./define";
import { getSiteConfig, siteBlocks, siteCollection } from "./registry";

const posts = defineCollection({ slug: "posts", label: "Post", fields: [] });
const products = defineCollection({
  slug: "products",
  label: "Product",
  fields: [],
});
const blog = defineSite({ slug: "blog", name: "Blog", collections: ["posts"] });
const registries = {
  sites: { blog },
  collections: { posts, products },
};

describe("getSiteConfig", () => {
  it("finds a registered site, and null for anything else", () => {
    expect(getSiteConfig("gerardyabut")?.name).toBe("Gerard Yabut");
    expect(getSiteConfig("my-portfolio")).toBeNull(); // renamed 2026-12-06
    expect(getSiteConfig("nope")).toBeNull();
    expect(getSiteConfig("toString")).toBeNull();
  });
});

describe("siteCollection", () => {
  it("returns the site and the collection's config", () => {
    expect(siteCollection("blog", "posts", registries)).toEqual({
      site: blog,
      config: posts,
    });
  });

  it("refuses an unknown site", () => {
    expect(() => siteCollection("shop", "posts", registries)).toThrow(
      'Unknown site: "shop"',
    );
  });

  it("refuses a collection that isn't on the site", () => {
    expect(() => siteCollection("blog", "products", registries)).toThrow(
      'Collection "products" is not on site "blog"',
    );
  });

  it("refuses an unknown collection", () => {
    expect(() => siteCollection("blog", "nope", registries)).toThrow(
      'Unknown collection: "nope"',
    );
  });
});

describe("siteBlocks", () => {
  it("is every block by default, else the site's list", () => {
    const keys = (site: Parameters<typeof siteBlocks>[0]) =>
      siteBlocks(site).map((block) => block.key);

    expect(keys(blog).sort()).toEqual(Object.keys(blockConfigs).sort());
    expect(
      keys(defineSite({ ...blog, slug: "landing", blocks: ["hero"] })),
    ).toEqual(["hero"]);
  });
});
