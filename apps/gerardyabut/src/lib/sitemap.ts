// sitemap.xml and robots.txt (docs/SEO_PLAN.md §3), as pure functions:
// app/sitemap.ts and app/robots.ts only fetch and call these.

import type { MetadataRoute } from "next";
import { postPath } from "./blog";

/** A published page, as the CMS's pages list returns it. */
export type SitemapPage = {
  slug: string;
  updatedAt: string;
  noindex: boolean;
  canonical: string | null;
};

/**
 * Every page search engines may index, as absolute URLs on `domain`.
 * Left out: `noindex` pages and pages whose canonical address is another
 * one (their main copy is elsewhere). Empty without a domain.
 */
export function sitemapEntries(
  domain: string | null,
  pages: SitemapPage[],
): MetadataRoute.Sitemap {
  if (!domain) return [];
  return pages.flatMap((page) => {
    const url = `${domain}/${page.slug === "home" ? "" : page.slug}`;
    if (page.noindex || (page.canonical && page.canonical !== url)) return [];
    return [{ url, lastModified: new Date(page.updatedAt) }];
  });
}

/** A published post, as the CMS's posts list returns it. */
export type SitemapPost = {
  slug: string;
  updatedAt: string;
  noindex?: boolean;
  canonical?: string | null;
};

/**
 * /blog and every post search engines may index (docs/BLOG_PLAN.md §3),
 * with the same rules as pages. /blog is as new as its newest post.
 */
export function blogSitemapEntries(
  domain: string | null,
  posts: SitemapPost[],
): MetadataRoute.Sitemap {
  if (!domain) return [];
  const newest = posts.reduce<string | null>(
    (latest, post) =>
      latest && latest > post.updatedAt ? latest : post.updatedAt,
    null,
  );
  const entries = posts.flatMap((post) => {
    const url = `${domain}${postPath(post.slug)}`;
    if (post.noindex || (post.canonical && post.canonical !== url)) return [];
    return [{ url, lastModified: new Date(post.updatedAt) }];
  });
  return [
    {
      url: `${domain}/blog`,
      ...(newest && { lastModified: new Date(newest) }),
    },
    ...entries,
  ];
}

/**
 * Production lets crawlers in (not the draft and API routes) and points
 * at the sitemap; every other deployment keeps them out, so preview
 * deployments never show up in search results.
 */
export function robotsRules({
  production,
  domain,
}: {
  production: boolean;
  domain: string | null;
}): MetadataRoute.Robots {
  if (!production) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    ...(domain && { sitemap: `${domain}/sitemap.xml` }),
  };
}

/** Vercel's production deployment, or anywhere outside Vercel. */
export function isProduction(env: { VERCEL_ENV?: string }): boolean {
  return !env.VERCEL_ENV || env.VERCEL_ENV === "production";
}
