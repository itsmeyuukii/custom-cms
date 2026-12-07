// docs/SEO_PLAN.md §3: the sitemap lists what search engines may index,
// and robots.txt keeps everything but production out of them.

import { describe, expect, it } from "vitest";
import {
  blogSitemapEntries,
  isProduction,
  robotsRules,
  sitemapEntries,
} from "./sitemap";

const page = (slug: string, extra = {}) => ({
  slug,
  updatedAt: "2026-12-01T00:00:00.000Z",
  noindex: false,
  canonical: null,
  ...extra,
});

describe("sitemapEntries", () => {
  it("lists every page on the domain, the home page at /", () => {
    expect(
      sitemapEntries("https://gerard.dev", [page("home"), page("about")]),
    ).toEqual([
      {
        url: "https://gerard.dev/",
        lastModified: new Date("2026-12-01T00:00:00.000Z"),
      },
      {
        url: "https://gerard.dev/about",
        lastModified: new Date("2026-12-01T00:00:00.000Z"),
      },
    ]);
  });

  it("leaves out hidden pages and pages whose main copy is elsewhere", () => {
    expect(
      sitemapEntries("https://gerard.dev", [
        page("hidden", { noindex: true }),
        page("copy", { canonical: "https://medium.com/@g/copy" }),
        page("self", { canonical: "https://gerard.dev/self" }),
      ]).map((entry) => entry.url),
    ).toEqual(["https://gerard.dev/self"]);
  });

  it("is empty without a domain: a sitemap can't hold relative URLs", () => {
    expect(sitemapEntries(null, [page("about")])).toEqual([]);
  });
});

describe("robotsRules", () => {
  it("lets crawlers in on production, pointing at the sitemap", () => {
    expect(
      robotsRules({ production: true, domain: "https://gerard.dev" }),
    ).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: "https://gerard.dev/sitemap.xml",
    });
    expect(robotsRules({ production: true, domain: null })).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    });
  });

  it("keeps crawlers out everywhere else", () => {
    expect(
      robotsRules({ production: false, domain: "https://gerard.dev" }),
    ).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});

describe("isProduction", () => {
  it("is Vercel's production, or anywhere outside Vercel", () => {
    expect(isProduction({ VERCEL_ENV: "production" })).toBe(true);
    expect(isProduction({})).toBe(true);
    expect(isProduction({ VERCEL_ENV: "preview" })).toBe(false);
    expect(isProduction({ VERCEL_ENV: "development" })).toBe(false);
  });
});

// docs/BLOG_PLAN.md §3: /blog and every post search engines may index.
describe("blogSitemapEntries", () => {
  const post = (slug: string, updatedAt: string, extra = {}) => ({
    slug,
    updatedAt,
    ...extra,
  });

  it("lists /blog, as new as its newest post, then each post", () => {
    expect(
      blogSitemapEntries("https://gerard.dev", [
        post("older", "2026-11-01T00:00:00.000Z"),
        post("newer", "2026-12-01T00:00:00.000Z"),
      ]),
    ).toEqual([
      {
        url: "https://gerard.dev/blog",
        lastModified: new Date("2026-12-01T00:00:00.000Z"),
      },
      {
        url: "https://gerard.dev/blog/older",
        lastModified: new Date("2026-11-01T00:00:00.000Z"),
      },
      {
        url: "https://gerard.dev/blog/newer",
        lastModified: new Date("2026-12-01T00:00:00.000Z"),
      },
    ]);
  });

  it("leaves out hidden posts and posts whose main copy is elsewhere", () => {
    const at = "2026-12-01T00:00:00.000Z";
    expect(
      blogSitemapEntries("https://gerard.dev", [
        post("hidden", at, { noindex: true }),
        post("copy", at, { canonical: "https://medium.com/@g/copy" }),
        post("self", at, { canonical: "https://gerard.dev/blog/self" }),
      ]).map((entry) => entry.url),
    ).toEqual(["https://gerard.dev/blog", "https://gerard.dev/blog/self"]);
  });

  it("lists /blog alone without posts, and nothing without a domain", () => {
    expect(blogSitemapEntries("https://gerard.dev", [])).toEqual([
      { url: "https://gerard.dev/blog" },
    ]);
    expect(blogSitemapEntries(null, [post("a", "2026-12-01")])).toEqual([]);
  });
});
