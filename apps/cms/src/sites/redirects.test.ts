// docs/SEO_PLAN.md §5: a redirect's ends are paths on the same site, so
// one can never send a visitor to another domain.

import { describe, expect, it } from "vitest";
import { parseRedirectPath } from "./redirects";

describe("parseRedirectPath", () => {
  it("takes a path on the site, tidied", () => {
    expect(parseRedirectPath(" /about ")).toEqual({ ok: true, path: "/about" });
    expect(parseRedirectPath("/blog/post/")).toEqual({
      ok: true,
      path: "/blog/post",
    });
    expect(parseRedirectPath("/")).toEqual({ ok: true, path: "/" });
  });

  it("refuses anything that isn't a plain path", () => {
    for (const input of [
      "",
      "about",
      "https://evil.example/x",
      "//evil.example",
      "/a b",
      "/a?b=1",
      "/a#b",
      "/\\evil",
    ]) {
      expect(parseRedirectPath(input)).toEqual({
        ok: false,
        message: expect.stringContaining("path"),
      });
    }
  });
});
