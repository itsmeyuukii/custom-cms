import { connection } from "next/server";
import { getSite, listPosts } from "@/lib/cms";
import { rssFeed } from "@/lib/rss";
import { siteMetadata, toSeoSite } from "@/lib/seo";

// The blog's RSS feed: the 20 newest posts (docs/BLOG_PLAN.md §3). Built
// per request (the CMS isn't there at build time), from fetches cached
// for 60 seconds. Links use the site's domain, else this request's.
export async function GET(request: Request) {
  await connection();
  const [site, list] = await Promise.all([
    getSite(),
    listPosts({ page: 1, pageSize: 20 }),
  ]);
  const seoSite = toSeoSite(site);
  const xml = rssFeed(
    {
      name: seoSite.settings.name,
      description: String(siteMetadata(seoSite).description ?? ""),
      base: site.domain ?? new URL(request.url).origin,
    },
    list?.posts ?? [],
  );
  return new Response(xml, {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
}
