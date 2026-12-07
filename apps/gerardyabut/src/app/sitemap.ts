import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getSite, listAllPosts, listPages } from "@/lib/cms";
import { blogSitemapEntries, sitemapEntries } from "@/lib/sitemap";

// Every published page and post search engines may index
// (docs/SEO_PLAN.md §3, docs/BLOG_PLAN.md §3).
// Built per request (the CMS isn't there at build time), from fetches
// cached for 60 seconds.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [site, pages, posts] = await Promise.all([
    getSite(),
    listPages(),
    listAllPosts(),
  ]);
  if (!site.domain) {
    console.warn("sitemap.xml is empty: the site has no domain in the CMS");
  }
  return [
    ...sitemapEntries(site.domain, pages),
    ...blogSitemapEntries(site.domain, posts),
  ];
}
