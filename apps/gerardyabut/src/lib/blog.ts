// The blog's pure helpers (docs/BLOG_PLAN.md §2, §3): addresses, paging,
// dates and a post's structured data for search engines.

/** Posts per list page. */
export const POSTS_PER_PAGE = 10;

/** A post's address on the site. */
export function postPath(slug: string): string {
  return `/blog/${slug}`;
}

/** The list's address: page 1 is plain /blog. */
export function blogHref({
  page,
  category,
}: {
  page: number;
  category?: string;
}): string {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/blog?${query}` : "/blog";
}

/** `?page=` as a page number from 1 (absent: 1), or null when invalid. */
export function parsePageParam(
  raw: string | string[] | undefined,
): number | null {
  if (raw === undefined) return 1;
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
}

/**
 * A stored date ("2026-12-01", or a timestamp) as "December 1, 2026". In
 * UTC, so the server's time zone can't move it a day.
 */
export function formatPostDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** schema.org BlogPosting for the post's page, empty values left out. */
export function blogPostingJsonLd(
  post: {
    title: string;
    slug: string;
    excerpt?: string;
    publishedAt?: string;
    updatedAt: string;
    cover?: { url: string } | null;
  },
  site: { name: string; domain: string | null },
) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    ...(post.excerpt && { description: post.excerpt }),
    ...(post.cover && { image: post.cover.url }),
    ...(post.publishedAt && { datePublished: post.publishedAt }),
    dateModified: post.updatedAt,
    author: { "@type": "Person", name: site.name },
    ...(site.domain && { url: `${site.domain}${postPath(post.slug)}` }),
  };
}
