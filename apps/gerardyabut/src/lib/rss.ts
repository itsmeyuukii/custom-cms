// /blog/rss.xml (docs/BLOG_PLAN.md §3): an RSS 2.0 feed of the newest
// posts. Pure, so the route only fetches and calls this.

import { postPath } from "./blog";

export type FeedPost = {
  slug: string;
  title: string;
  excerpt?: string;
  publishedAt?: string;
};

/** Text for XML: what the CMS wrote can't become markup. */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RFC 822, as RSS wants, or null for a missing or unreadable date. */
function rssDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toUTCString();
}

function item(base: string, post: FeedPost): string {
  const link = escapeXml(`${base}${postPath(post.slug)}`);
  const date = rssDate(post.publishedAt);
  return [
    "<item>",
    `<title>${escapeXml(post.title)}</title>`,
    `<link>${link}</link>`,
    `<guid isPermaLink="true">${link}</guid>`,
    post.excerpt ? `<description>${escapeXml(post.excerpt)}</description>` : "",
    date ? `<pubDate>${date}</pubDate>` : "",
    "</item>",
  ].join("");
}

/**
 * The feed: the site as the channel, `base` (the site's address) making
 * every link absolute, one item per post in the order given.
 */
export function rssFeed(
  site: { name: string; description: string; base: string },
  posts: FeedPost[],
): string {
  const blog = escapeXml(`${site.base}/blog`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    `<title>${escapeXml(site.name)}</title>`,
    `<link>${blog}</link>`,
    `<description>${escapeXml(site.description)}</description>`,
    `<atom:link href="${blog}/rss.xml" rel="self" type="application/rss+xml"/>`,
    ...posts.map((post) => item(site.base, post)),
    "</channel>",
    "</rss>",
  ].join("\n");
}
