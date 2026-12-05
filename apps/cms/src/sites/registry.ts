// Site registry (docs/MULTI_SITE_PLAN.md §1), like the collection
// registry: everything that needs a site looks it up here by slug.

import { collectionRegistry } from "@/collections/registry";
import type { CollectionConfig } from "@/collections/types";
import { blockConfigs, type BlockConfig } from "@/components/blocks/configs";
import type { SiteConfig } from "./define";
import { e2eSite } from "./e2e.site";
import { myPortfolio } from "./my-portfolio.site";

export const siteRegistry: Record<string, SiteConfig> = {
  [myPortfolio.slug]: myPortfolio,
  ...(process.env.CMS_E2E_SITE === "1" && { [e2eSite.slug]: e2eSite }),
};

/**
 * The site the unscoped admin and API routes act on until they move
 * under a site (MULTI_SITE_PLAN.md §4-§5). Phase 5 removes it.
 */
export const LEGACY_API_SITE = myPortfolio.slug;

export function getSiteConfig(
  slug: string,
  sites: Record<string, SiteConfig> = siteRegistry,
): SiteConfig | null {
  return Object.hasOwn(sites, slug) ? sites[slug] : null;
}

/**
 * The site and collection a create action writes to, refusing an
 * unknown site or a collection the site doesn't have.
 */
export function siteCollection(
  siteSlug: string,
  collectionSlug: string,
  {
    sites = siteRegistry,
    collections = collectionRegistry,
  }: {
    sites?: Record<string, SiteConfig>;
    collections?: Record<string, CollectionConfig>;
  } = {},
): { site: SiteConfig; config: CollectionConfig } {
  const site = getSiteConfig(siteSlug, sites);
  if (!site) throw new Error(`Unknown site: "${siteSlug}"`);
  if (!Object.hasOwn(collections, collectionSlug)) {
    throw new Error(`Unknown collection: "${collectionSlug}"`);
  }
  if (!site.collections.includes(collectionSlug)) {
    throw new Error(
      `Collection "${collectionSlug}" is not on site "${siteSlug}"`,
    );
  }
  return { site, config: collections[collectionSlug] };
}

/** The blocks a site's pages can use: its `blocks`, or every block. */
export function siteBlocks(site: SiteConfig): BlockConfig[] {
  return Object.values(blockConfigs).filter(
    (block) => !site.blocks || site.blocks.includes(block.key),
  );
}
