import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getSite, listPages } from "@/lib/cms";
import { sitemapEntries } from "@/lib/sitemap";

// Every published page search engines may index (docs/SEO_PLAN.md §3).
// Built per request (the CMS isn't there at build time), from fetches
// cached for 60 seconds.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [site, pages] = await Promise.all([getSite(), listPages()]);
  if (!site.domain) {
    console.warn("sitemap.xml is empty: the site has no domain in the CMS");
  }
  return sitemapEntries(site.domain, pages);
}
