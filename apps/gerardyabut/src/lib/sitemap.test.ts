// docs/SEO_PLAN.md §3: the sitemap lists what search engines may index,
// and robots.txt keeps everything but production out of them.

import { describe, expect, it } from "vitest";
import { isProduction, robotsRules, sitemapEntries } from "./sitemap";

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
