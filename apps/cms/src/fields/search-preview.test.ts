// docs/SEO_PLAN.md §4: the editor's mock search result follows the same
// fallbacks as the site (§1, §3) as the form is edited.

import { describe, expect, it } from "vitest";
import { clip, searchPreview, type PreviewSite } from "./search-preview";

const site: PreviewSite = {
  domain: "https://gerard.dev",
  slug: "gerardyabut",
  name: "Gerard",
  titleTemplate: "%s | Gerard",
  defaultDesc: "Default description.",
  homeTitle: "Gerard, Developer",
};

const page = {
  titleFields: ["seoTitle", "title"],
  descFields: ["seoDesc"],
  slugField: "slug",
  pathPrefix: "/",
};

describe("searchPreview", () => {
  it("shows the SEO title through the site's pattern, else the title", () => {
    expect(
      searchPreview({
        ...page,
        site,
        values: { title: "About", slug: "about" },
      }),
    ).toEqual({
      url: "gerard.dev/about",
      title: "About | Gerard",
      description: "Default description.",
    });
    expect(
      searchPreview({
        ...page,
        site,
        values: { title: "About", seoTitle: "About me", slug: "about" },
      }).title,
    ).toBe("About me | Gerard");
  });

  it("puts the home page at / with its SEO title whole, else the site's", () => {
    const home = { title: "Home", slug: "home" };
    expect(searchPreview({ ...page, site, values: home })).toMatchObject({
      url: "gerard.dev",
      title: "Gerard, Developer",
    });
    expect(
      searchPreview({ ...page, site, values: { ...home, seoTitle: "Gerard" } })
        .title,
    ).toBe("Gerard");
  });

  it("takes the first description that's filled in", () => {
    const post = {
      ...page,
      descFields: ["seoDesc", "excerpt"],
      pathPrefix: "/blog/",
    };
    const values = { title: "Hi", slug: "hi", seoDesc: " ", excerpt: "Ex." };
    expect(searchPreview({ ...post, site, values })).toMatchObject({
      url: "gerard.dev/blog/hi",
      description: "Ex.",
    });
    expect(
      searchPreview({
        ...post,
        site: { ...site, defaultDesc: undefined },
        values: { title: "Hi", slug: "hi" },
      }).description,
    ).toBeNull();
  });

  it("names the site by its slug until it has a domain; the pattern defaults to %s | name", () => {
    expect(
      searchPreview({
        ...page,
        site: {
          slug: "gerardyabut",
          name: "Gerard",
          domain: null,
          homeTitle: "Gerard",
        },
        values: { title: "About", slug: "about" },
      }),
    ).toMatchObject({ url: "gerardyabut/about", title: "About | Gerard" });
  });
});

describe("clip", () => {
  it("cuts long text at a word, with an ellipsis", () => {
    expect(clip("short", 10)).toBe("short");
    expect(clip("one two three four", 12)).toBe("one two…");
  });
});
