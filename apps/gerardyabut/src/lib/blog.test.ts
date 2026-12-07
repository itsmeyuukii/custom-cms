// docs/BLOG_PLAN.md §2, §3: the blog's addresses, dates, paging and a
// post's structured data.

import { describe, expect, it } from "vitest";
import {
  blogHref,
  blogPostingJsonLd,
  formatPostDate,
  parsePageParam,
  postPath,
} from "./blog";

describe("postPath and blogHref", () => {
  it("put posts under /blog, a list page and category in the query", () => {
    expect(postPath("hello-world")).toBe("/blog/hello-world");
    expect(blogHref({ page: 1 })).toBe("/blog");
    expect(blogHref({ page: 3 })).toBe("/blog?page=3");
    expect(blogHref({ page: 2, category: "notes" })).toBe(
      "/blog?category=notes&page=2",
    );
  });
});

describe("parsePageParam", () => {
  it("is a whole page number from 1, else null", () => {
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("2")).toBe(2);
    for (const raw of ["0", "-1", "1.5", "two", "", ["2", "3"]]) {
      expect(parsePageParam(raw)).toBeNull();
    }
  });
});

describe("formatPostDate", () => {
  it("writes a stored date out, whatever the server's time zone", () => {
    expect(formatPostDate("2026-12-01")).toBe("December 1, 2026");
    expect(formatPostDate("2026-12-01T23:30:00.000Z")).toBe("December 1, 2026");
    expect(formatPostDate(undefined)).toBeNull();
  });
});

describe("blogPostingJsonLd", () => {
  it("describes the post for search engines", () => {
    expect(
      blogPostingJsonLd(
        {
          title: "Hello",
          slug: "hello",
          excerpt: "Hi there.",
          publishedAt: "2026-12-01",
          updatedAt: "2026-12-02T00:00:00.000Z",
          cover: { url: "https://cdn.example/c.png" },
        },
        { name: "Gerard", domain: "https://gerard.dev" },
      ),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Hello",
      description: "Hi there.",
      image: "https://cdn.example/c.png",
      datePublished: "2026-12-01",
      dateModified: "2026-12-02T00:00:00.000Z",
      author: { "@type": "Person", name: "Gerard" },
      url: "https://gerard.dev/blog/hello",
    });
  });

  it("leaves out what the post doesn't have", () => {
    expect(
      blogPostingJsonLd(
        { title: "Bare", slug: "bare", updatedAt: "2026-12-02" },
        { name: "Gerard", domain: null },
      ),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Bare",
      dateModified: "2026-12-02",
      author: { "@type": "Person", name: "Gerard" },
    });
  });
});
