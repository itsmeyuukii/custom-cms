// Thin, app-local client for the CMS's public REST API (/api/v1).
// Not a shared package — per docs/MONOREPO_PLAN.md, that's only worth
// building once 2+ sites duplicate this. Fetch here, not client-side:
// server-to-server has no CORS concerns, and the CMS sets no CORS headers.
//
// Cached for 60 seconds (this Next.js doesn't cache fetch by default), so
// an edit in the CMS shows up within a minute without a redeploy.

import type { ResolvedImage } from "@custom-cms/blocks";
import { safePreviewPath } from "@custom-cms/preview";
import type { StoredBlock } from "@custom-cms/blocks/renderer";
import type { SiteSettings } from "@custom-cms/blocks-gerardyabut";
import { POSTS_PER_PAGE } from "./blog";
import type { SitemapPage } from "./sitemap";

export type CmsSite = {
  slug: string;
  name: string;
  domain: string | null;
  // Null until someone saves the site's details in the CMS.
  settings: (SiteSettings & SiteSeoDefaults) | null;
};

/** The SEO defaults every site has (docs/SEO_PLAN.md §2). */
export type SiteSeoDefaults = {
  seoTitleTemplate?: string;
  seoDefaultDesc?: string;
  seoDefaultImage?: ResolvedImage | null;
};

export type CmsPage = {
  id: string;
  slug: string;
  title: string;
  // Each block's references (projects, images) come resolved
  // (docs/BLOCK_LIBRARIES_PLAN.md §5).
  blocks: StoredBlock[];
  // Its SEO fields (docs/SEO_PLAN.md §1), the share image resolved.
  seoTitle: string | null;
  seoDesc: string | null;
  seoImage: ResolvedImage | null;
  noindex: boolean;
  canonical: string | null;
};

type ApiEnvelope<T> =
  { data: T } | { error: { code: string; message: string } };

/**
 * The CMS holds several sites' content; this app reads only its own,
 * under /api/v1/sites/<CMS_SITE> (docs/MULTI_SITE_PLAN.md §5).
 */
function siteApiUrl(path = ""): string {
  const baseUrl = process.env.CMS_API_URL;
  if (!baseUrl) {
    throw new Error("CMS_API_URL is not set");
  }
  const site = process.env.CMS_SITE;
  if (!site) {
    throw new Error("CMS_SITE is not set");
  }
  const base = `${baseUrl}/api/v1/sites/${encodeURIComponent(site)}`;
  return path ? `${base}/${path}` : base;
}

/** The response's data, null on a 404, and an error for anything else. */
async function cmsGet<T>(
  url: string,
  init: RequestInit = { next: { revalidate: 60 } },
): Promise<T | null> {
  const res = await fetch(url, init);

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`CMS request failed: ${res.status} ${res.statusText}`);
  }

  const body = (await res.json()) as ApiEnvelope<T>;
  if ("error" in body) {
    throw new Error(`CMS returned an error: ${body.error.message}`);
  }
  return body.data;
}

/** This site: its name and settings (the nav and footer). */
export async function getSite(): Promise<CmsSite> {
  const site = await cmsGet<CmsSite>(siteApiUrl());
  if (!site) {
    throw new Error(`CMS has no site "${process.env.CMS_SITE}"`);
  }
  return site;
}

/**
 * A published page, or null if there's none with that slug. In Draft Mode
 * (`draft`, docs/SITE_PREVIEW_PLAN.md §3) its newest draft instead, from
 * the CMS's draft endpoint with this site's preview secret, never cached.
 * Without a secret, Draft Mode shows the published page.
 */
export async function getPage(
  slug: string,
  { draft = false }: { draft?: boolean } = {},
): Promise<CmsPage | null> {
  const path = `pages/${encodeURIComponent(slug)}`;
  const secret = process.env.CMS_PREVIEW_SECRET;
  if (draft && secret) {
    return cmsGet<CmsPage>(siteApiUrl(`preview/${path}`), {
      cache: "no-store",
      headers: { authorization: `Bearer ${secret}` },
    });
  }
  return cmsGet<CmsPage>(siteApiUrl(path));
}

/** Every row of a list, paging through it 100 at a time (the API's cap). */
async function listAll<T>(
  collection: string,
  query: Record<string, string> = {},
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "100",
      ...query,
    });
    const res = await fetch(siteApiUrl(`${collection}?${params}`), {
      next: { revalidate: 60 },
    });
    if (!res.ok) {
      throw new Error(`CMS request failed: ${res.status} ${res.statusText}`);
    }
    const body = (await res.json()) as { data: T[]; meta: { total: number } };
    rows.push(...body.data);
    if (body.data.length === 0 || rows.length >= body.meta.total) {
      return rows;
    }
  }
}

/** Every published page, for the sitemap (docs/SEO_PLAN.md §3). */
export function listPages(): Promise<SitemapPage[]> {
  return listAll<SitemapPage>("pages");
}

/**
 * Where an old address of this site leads now (docs/SEO_PLAN.md §5), or
 * null. Only a plain path on this site is followed, whatever the CMS says.
 */
export async function getRedirect(path: string): Promise<string | null> {
  const redirect = await cmsGet<{ to: string }>(
    siteApiUrl(`redirects?path=${encodeURIComponent(path)}`),
  );
  return redirect && safePreviewPath(redirect.to) ? redirect.to : null;
}

/** A post's category (docs/BLOG_PLAN.md §2). */
export type CmsCategory = {
  id: string;
  slug: string;
  name: string;
  description?: string;
};

/** A published post, its category and images resolved. */
export type CmsPost = {
  id: string;
  slug: string;
  title: string;
  excerpt?: string;
  // Markdown (docs/BLOG_PLAN.md decision 1).
  body?: string;
  publishedAt?: string;
  category?: CmsCategory | null;
  cover?: ResolvedImage | null;
  seoTitle?: string;
  seoDesc?: string;
  seoImage?: ResolvedImage | null;
  noindex?: boolean;
  canonical?: string;
  createdAt: string;
  updatedAt: string;
};

export type PostList = {
  posts: CmsPost[];
  page: number;
  pageCount: number;
  category: CmsCategory | null;
};

/**
 * One page of published posts, newest published first, optionally in one
 * category (by its slug). Null when that category doesn't exist.
 */
export async function listPosts({
  page,
  category,
  pageSize = POSTS_PER_PAGE,
}: {
  page: number;
  category?: string;
  pageSize?: number;
}): Promise<PostList | null> {
  let found: CmsCategory | null = null;
  if (category) {
    found = await cmsGet<CmsCategory>(
      siteApiUrl(`categories/${encodeURIComponent(category)}`),
    );
    if (!found) return null;
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    sort: "-publishedAt",
    populate: "category,cover",
  });
  if (found) params.set("where[category]", found.id);

  const res = await fetch(siteApiUrl(`posts?${params}`), {
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error(`CMS request failed: ${res.status} ${res.statusText}`);
  }
  const body = (await res.json()) as {
    data: CmsPost[];
    meta: { total: number };
  };
  return {
    posts: body.data,
    page,
    pageCount: Math.max(1, Math.ceil(body.meta.total / pageSize)),
    category: found,
  };
}

/**
 * A published post with its category and images, or null. In Draft Mode
 * its newest draft instead (docs/BLOG_PLAN.md §4), like `getPage`.
 */
export async function getPost(
  slug: string,
  { draft = false }: { draft?: boolean } = {},
): Promise<CmsPost | null> {
  const params = new URLSearchParams({ populate: "category,cover,seoImage" });
  const path = `posts/${encodeURIComponent(slug)}?${params}`;
  const secret = process.env.CMS_PREVIEW_SECRET;
  if (draft && secret) {
    return cmsGet<CmsPost>(siteApiUrl(`preview/${path}`), {
      cache: "no-store",
      headers: { authorization: `Bearer ${secret}` },
    });
  }
  return cmsGet<CmsPost>(siteApiUrl(path));
}

/**
 * Every published post, newest published first, for the sitemap
 * (docs/BLOG_PLAN.md §3).
 */
export function listAllPosts(): Promise<CmsPost[]> {
  return listAll<CmsPost>("posts", { sort: "-publishedAt" });
}
