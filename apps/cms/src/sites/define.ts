// A site: one frontend's content (docs/MULTI_SITE_PLAN.md §1). Defined in
// code like blocks and collections; the Site row only holds what differs
// per environment.

import type { Field } from "@custom-cms/blocks";
import type { BlockKey } from "@/components/blocks/configs";

export type SiteConfig = {
  /** URL and API segment: lowercase letters and digits, single hyphens. */
  slug: string;
  /** Shown in the admin's site switcher. */
  name: string;
  /** Slugs of the collections this site has (checked by ./check.ts). */
  collections: readonly string[];
  /** The blocks its pages can use. Default: all of them. */
  blocks?: readonly BlockKey[];
  /**
   * Site-wide details its frontend shows on every page (nav, footer),
   * edited on the site's Settings page (docs/BLOCK_LIBRARIES_PLAN.md §2).
   * Served publicly by GET /api/v1/sites/<site>: nothing private here.
   */
  settings?: readonly Field[];
  /**
   * The collections whose documents its frontend shows, and the path that
   * shows a document (docs/SITE_PREVIEW_PLAN.md §4). Only these get a
   * Preview button on the site.
   */
  preview?: Readonly<Record<string, (data: Record<string, unknown>) => string>>;
};

export function defineSite<const C extends SiteConfig>(config: C): C {
  return config;
}
