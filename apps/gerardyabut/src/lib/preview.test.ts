// docs/SITE_PREVIEW_PLAN.md §3: the link that turns Draft Mode on, and
// where "Exit preview" goes back to.

import { signPreview } from "@custom-cms/preview";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exitPath, previewTarget } from "./preview";

beforeEach(() => {
  vi.stubEnv("CMS_SITE", "gerardyabut");
  vi.stubEnv("CMS_PREVIEW_SECRET", "s3cret");
});
afterEach(() => vi.unstubAllEnvs());

const link = (claims: { site?: string; path?: string; exp?: number } = {}) =>
  signPreview("s3cret", {
    site: "gerardyabut",
    path: "/about",
    exp: Date.now() + 60_000,
    ...claims,
  });

describe("previewTarget", () => {
  it("is the link's path when it's genuine and for this site", async () => {
    expect(await previewTarget(await link())).toBe("/about");
  });

  it("is null for another site, an expired link or no token", async () => {
    expect(await previewTarget(await link({ site: "other" }))).toBeNull();
    expect(await previewTarget(await link({ exp: Date.now() - 1 }))).toBeNull();
    expect(await previewTarget(null)).toBeNull();
  });

  it("is null when the site has no preview secret", async () => {
    const token = await link();
    vi.stubEnv("CMS_PREVIEW_SECRET", "");
    expect(await previewTarget(token)).toBeNull();
  });
});

describe("exitPath", () => {
  const request = (referer?: string) =>
    new Request("https://site.test/api/draft/exit", {
      method: "POST",
      headers: referer ? { referer } : {},
    });

  it("goes back to the page on this site the visitor came from", () => {
    expect(exitPath(request("https://site.test/about?x=1"))).toBe("/about");
  });

  it("goes home otherwise", () => {
    expect(exitPath(request())).toBe("/");
    expect(exitPath(request("https://evil.test/about"))).toBe("/");
    expect(exitPath(request("not a url"))).toBe("/");
  });
});
