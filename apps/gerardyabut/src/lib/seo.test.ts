// docs/SEO_PLAN.md §3: the site's metadata, from a page's SEO fields and
// the site's SEO defaults, with the fallbacks of §1.

import type { ResolvedImage } from "@custom-cms/blocks";
import { describe, expect, it } from "vitest";
import { pageMetadata, postMetadata, siteMetadata, type SeoSite } from "./seo";

const image = (id: string): ResolvedImage => ({
  id,
  url: `https://cdn.example/${id}.png`,
  alt: `Alt ${id}`,
  filename: `${id}.png`,
  mimeType: "image/png",
  size: 1,
});

const site = (settings: Partial<SeoSite["settings"]> = {}): SeoSite => ({
  domain: "https://gerard.dev",
  settings: { name: "Gerard", role: "Developer", ...settings },
});

const page = { title: "About" };

describe("siteMetadata", () => {
  it("titles pages with the site's pattern, or '%s | name'", () => {
    expect(siteMetadata(site()).title).toEqual({
      default: "Gerard, Developer",
      template: "%s | Gerard",
    });
    expect(
      siteMetadata(site({ seoTitleTemplate: "Gerard — %s" })).title,
    ).toMatchObject({ template: "Gerard — %s" });
  });

  it("resolves URLs against the site's domain, when it has one", () => {
    expect(siteMetadata(site()).metadataBase).toEqual(
      new URL("https://gerard.dev"),
    );
    expect(
      siteMetadata({ ...site(), domain: null }).metadataBase,
    ).toBeUndefined();
  });

  it("describes the site with its default description, or its name and role", () => {
    expect(siteMetadata(site()).description).toBe("Gerard, Developer.");
    expect(siteMetadata(site({ seoDefaultDesc: "Hello." })).description).toBe(
      "Hello.",
    );
  });
});

describe("pageMetadata", () => {
  it("uses the SEO title, else the page's title", () => {
    expect(pageMetadata(page, site(), "/about").title).toBe("About");
    expect(
      pageMetadata({ ...page, seoTitle: "About me" }, site(), "/about").title,
    ).toBe("About me");
  });

  it("falls back to the site's description and share image", () => {
    const metadata = pageMetadata(
      page,
      site({ seoDefaultDesc: "Default.", seoDefaultImage: image("site") }),
      "/about",
    );
    expect(metadata.description).toBe("Default.");
    expect(metadata.openGraph).toMatchObject({
      title: "About | Gerard",
      description: "Default.",
      url: "/about",
      siteName: "Gerard",
      type: "website",
      images: [{ url: "https://cdn.example/site.png", alt: "Alt site" }],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["https://cdn.example/site.png"],
    });
  });

  it("prefers the page's own description and image", () => {
    const metadata = pageMetadata(
      { ...page, seoDesc: "Mine.", seoImage: image("page") },
      site({ seoDefaultDesc: "Default.", seoDefaultImage: image("site") }),
      "/about",
    );
    expect(metadata.description).toBe("Mine.");
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: "https://cdn.example/page.png" }],
    });
  });

  it("is a small card without any image", () => {
    const metadata = pageMetadata(page, site(), "/about");
    expect(metadata.twitter).toMatchObject({ card: "summary" });
    expect(metadata.openGraph).not.toHaveProperty("images");
  });

  it("points canonical at the page's own address, or the one it names", () => {
    expect(pageMetadata(page, site(), "/about").alternates).toEqual({
      canonical: "/about",
    });
    expect(
      pageMetadata(
        { ...page, canonical: "https://medium.com/@g/about" },
        site(),
        "/about",
      ).alternates,
    ).toEqual({ canonical: "https://medium.com/@g/about" });
    // Without a domain a relative address means nothing.
    expect(
      pageMetadata(page, { ...site(), domain: null }, "/about").alternates,
    ).toBeUndefined();
  });

  it("keeps hidden pages and drafts out of search engines", () => {
    expect(pageMetadata(page, site(), "/about").robots).toBeUndefined();
    expect(
      pageMetadata({ ...page, noindex: true }, site(), "/about").robots,
    ).toEqual({ index: false });
    expect(
      pageMetadata(page, site(), "/about", { draft: true }).robots,
    ).toEqual({ index: false });
  });

  it("titles the home page with its SEO title whole, else the site's", () => {
    const home = { title: "Home" };
    expect(pageMetadata(home, site(), "/", { home: true }).title).toBe(
      undefined,
    );
    expect(
      pageMetadata(home, site(), "/", { home: true }).openGraph,
    ).toMatchObject({ title: "Gerard, Developer" });
    expect(
      pageMetadata({ ...home, seoTitle: "Gerard Yabut" }, site(), "/", {
        home: true,
      }).title,
    ).toEqual({ absolute: "Gerard Yabut" });
  });
});

// docs/BLOG_PLAN.md §3: a post is an article; its excerpt and cover stand
// in for a missing SEO description and share image.
describe("postMetadata", () => {
  const post = {
    title: "Hello",
    slug: "hello",
    excerpt: "The excerpt.",
    cover: image("cover"),
    publishedAt: "2026-12-01",
  };

  it("falls back to the excerpt and cover", () => {
    const metadata = postMetadata(post, site());
    expect(metadata.title).toBe("Hello");
    expect(metadata.description).toBe("The excerpt.");
    expect(metadata.alternates).toEqual({ canonical: "/blog/hello" });
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-12-01",
      url: "/blog/hello",
      images: [{ url: "https://cdn.example/cover.png" }],
    });
  });

  it("prefers the post's own SEO fields", () => {
    const metadata = postMetadata(
      { ...post, seoDesc: "Search.", seoImage: image("seo") },
      site(),
    );
    expect(metadata.description).toBe("Search.");
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: "https://cdn.example/seo.png" }],
    });
  });

  it("keeps drafts out of search engines", () => {
    expect(postMetadata(post, site(), { draft: true }).robots).toEqual({
      index: false,
    });
  });
});
