// docs/MULTI_SITE_PLAN.md §4: the site switcher links to the same
// section on the other site, or its pages when that site lacks it.

import { describe, expect, it } from "vitest";
import { defineSite } from "./define";
import { siteHref, switchSiteHref } from "./nav";

const blog = defineSite({
  slug: "blog",
  name: "Blog",
  collections: ["posts", "categories"],
});
const shop = defineSite({ slug: "shop", name: "Shop", collections: ["posts"] });

describe("siteHref", () => {
  it("builds admin paths under the site", () => {
    expect(siteHref("blog", "pages")).toBe("/admin/sites/blog/pages");
    expect(siteHref("blog", "pages", "new")).toBe(
      "/admin/sites/blog/pages/new",
    );
    expect(siteHref("blog", "c", "posts", "abc")).toBe(
      "/admin/sites/blog/c/posts/abc",
    );
  });
});

describe("switchSiteHref", () => {
  it.each([
    ["/admin/sites/blog/pages", "/admin/sites/shop/pages"],
    ["/admin/sites/blog/pages/abc123", "/admin/sites/shop/pages"],
    ["/admin/sites/blog/c/posts", "/admin/sites/shop/c/posts"],
    ["/admin/sites/blog/c/posts/abc123", "/admin/sites/shop/c/posts"],
    ["/admin/sites/blog/c/categories/new", "/admin/sites/shop/pages"],
    ["/admin/sites/blog/settings", "/admin/sites/shop/settings"],
    ["/admin/sites/blog/redirects", "/admin/sites/shop/redirects"],
    ["/admin/sites/blog", "/admin/sites/shop/pages"],
    ["/admin/media", "/admin/sites/shop/pages"],
  ])("from %s goes to %s", (pathname, href) => {
    expect(switchSiteHref(pathname, shop)).toBe(href);
  });

  it("keeps a collection the other site has", () => {
    expect(switchSiteHref("/admin/sites/shop/c/posts/x", blog)).toBe(
      "/admin/sites/blog/c/posts",
    );
  });
});
