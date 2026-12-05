// The admin's site routes (docs/MULTI_SITE_PLAN.md §4): an unknown site,
// or a collection the site doesn't have, is a 404.

import { notFound } from "next/navigation";
import type { CollectionConfig } from "@/collections/types";
import type { SiteConfig } from "./define";
import { getSiteConfig, siteCollection } from "./registry";

export function requireSite(slug: string): SiteConfig {
  return getSiteConfig(slug) ?? notFound();
}

export function requireSiteCollection(
  siteSlug: string,
  collectionSlug: string,
): { site: SiteConfig; config: CollectionConfig } {
  try {
    return siteCollection(siteSlug, collectionSlug);
  } catch {
    notFound();
  }
}
