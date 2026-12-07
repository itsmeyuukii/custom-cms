// docs/BLOG_PLAN.md §3: /blog/rss.xml, an RSS 2.0 feed of the newest posts.

import { describe, expect, it } from "vitest";
import { rssFeed } from "./rss";

const site = {
  name: "Gerard Yabut",
  description: "Notes on building things.",
  base: "https://gerard.dev",
};

describe("rssFeed", () => {
  it("is an RSS 2.0 channel with an item per post", () => {
    const xml = rssFeed(site, [
      {
        slug: "hello",
        title: "Hello",
        excerpt: "The first one.",
        publishedAt: "2026-12-01",
      },
    ]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("<title>Gerard Yabut</title>");
    expect(xml).toContain("<link>https://gerard.dev/blog</link>");
    expect(xml).toContain(
      "<description>Notes on building things.</description>",
    );
    expect(xml).toContain(
      '<atom:link href="https://gerard.dev/blog/rss.xml" rel="self" type="application/rss+xml"/>',
    );
    expect(xml).toContain("<item><title>Hello</title>");
    expect(xml).toContain("<link>https://gerard.dev/blog/hello</link>");
    expect(xml).toContain(
      '<guid isPermaLink="true">https://gerard.dev/blog/hello</guid>',
    );
    expect(xml).toContain("<description>The first one.</description>");
    expect(xml).toContain("<pubDate>Tue, 01 Dec 2026 00:00:00 GMT</pubDate>");
  });

  it("escapes what the CMS wrote", () => {
    const xml = rssFeed({ ...site, name: "A & B" }, [
      { slug: "x", title: '<b>Tom & "Jerry"</b>', excerpt: "it's" },
    ]);
    expect(xml).toContain("<title>A &amp; B</title>");
    expect(xml).toContain(
      "<title>&lt;b&gt;Tom &amp; &quot;Jerry&quot;&lt;/b&gt;</title>",
    );
    expect(xml).toContain("<description>it&apos;s</description>");
    expect(xml).not.toContain("<b>");
  });

  it("leaves out a missing excerpt or date", () => {
    const xml = rssFeed(site, [{ slug: "bare", title: "Bare" }]);
    expect(xml).toContain(
      '<item><title>Bare</title><link>https://gerard.dev/blog/bare</link><guid isPermaLink="true">https://gerard.dev/blog/bare</guid></item>',
    );
  });
});
