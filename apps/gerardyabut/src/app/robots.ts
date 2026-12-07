import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getSite } from "@/lib/cms";
import { isProduction, robotsRules } from "@/lib/sitemap";

// Crawlers in on production only, pointed at the sitemap
// (docs/SEO_PLAN.md §3). Built per request, like the sitemap.
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const site = await getSite();
  return robotsRules({
    production: isProduction({ VERCEL_ENV: process.env.VERCEL_ENV }),
    domain: site.domain,
  });
}
