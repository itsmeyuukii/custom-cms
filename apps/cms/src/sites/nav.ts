// Admin paths under a site (docs/MULTI_SITE_PLAN.md §4). Pure, so the
// client-side switcher and the server pages build them the same way.

import type { SiteConfig } from "./define";

export function siteHref(site: string, ...segments: string[]): string {
  return ["/admin/sites", site, ...segments].join("/");
}

/**
 * Where the switcher sends you on `to`: the same section (pages, a
 * collection's list, settings) when `to` has it, else its pages. A
 * record's page isn't kept: the record belongs to the other site.
 */
export function switchSiteHref(pathname: string, to: SiteConfig): string {
  const [, admin, sites, , section, collection] = pathname.split("/");
  if (admin === "admin" && sites === "sites") {
    if (section === "settings" || section === "redirects") {
      return siteHref(to.slug, section);
    }
    if (section === "c" && collection && to.collections.includes(collection)) {
      return siteHref(to.slug, "c", collection);
    }
  }
  return siteHref(to.slug, "pages");
}
