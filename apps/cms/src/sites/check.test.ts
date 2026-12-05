// docs/MULTI_SITE_PLAN.md §1: site config mistakes a type can't catch
// fail CI instead of the first request that reads the site.

import { describe, expect, it } from "vitest";
import { collectionRegistry } from "@/collections/registry";
import { blockConfigs, type BlockKey } from "@/components/blocks/configs";
import { siteProblems } from "./check";
import { defineSite } from "./define";
import { e2eSite } from "./e2e.site";
import { LEGACY_API_SITE, siteRegistry } from "./registry";

const collections = ["posts", "categories"];
const blocks = ["hero", "card-grid"];

describe("siteProblems", () => {
  it("accepts a valid site", () => {
    const site = defineSite({
      slug: "my-site-2",
      name: "My Site",
      collections: ["posts"],
      blocks: ["hero"],
    });
    expect(siteProblems([site], collections, blocks)).toEqual([]);
  });

  it.each(["My-Site", "my_site", "-site", "site-", "my--site", ""])(
    "reports the slug %j",
    (slug) => {
      const site = defineSite({ slug, name: "x", collections: [] });
      expect(siteProblems([site], collections, blocks)).toEqual([
        `Site "${slug}": slug must be lowercase letters and digits, separated by single hyphens`,
      ]);
    },
  );

  it("reports unknown collections and blocks", () => {
    const site = defineSite({
      slug: "shop",
      name: "Shop",
      collections: ["posts", "products"],
      blocks: ["hero", "carousel" as BlockKey],
    });
    expect(siteProblems([site], collections, blocks)).toEqual([
      'Site "shop": unknown collection "products"',
      'Site "shop": unknown block "carousel"',
    ]);
  });

  it("reports a slug used twice", () => {
    const a = defineSite({ slug: "shop", name: "A", collections: [] });
    const b = defineSite({ slug: "shop", name: "B", collections: [] });
    expect(siteProblems([a, b], collections, blocks)).toEqual([
      'Site "shop": slug used by more than one site',
    ]);
  });

  it("finds nothing wrong with the real registry, e2e site included", () => {
    expect(
      siteProblems(
        [...Object.values(siteRegistry), e2eSite],
        Object.keys(collectionRegistry),
        Object.keys(blockConfigs),
      ),
    ).toEqual([]);
  });

  it("serves the legacy API as a registered site", () => {
    expect(Object.hasOwn(siteRegistry, LEGACY_API_SITE)).toBe(true);
  });
});
