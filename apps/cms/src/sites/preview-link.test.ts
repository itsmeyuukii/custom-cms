// docs/SITE_PREVIEW_PLAN.md §4: where the admin's Preview button sends an
// editor: the site's /api/draft with a fresh signed link.

import { verifyPreview } from "@custom-cms/preview";
import { describe, expect, it } from "vitest";
import { pagePath, previewUrl } from "./preview-link";

describe("pagePath", () => {
  it("is / for the home page and /<slug> otherwise", () => {
    expect(pagePath("home")).toBe("/");
    expect(pagePath("about")).toBe("/about");
  });
});

describe("previewUrl", () => {
  const now = 1_800_000_000_000;

  it("links to the site's draft route with a 10-minute signed token", async () => {
    const url = await previewUrl({
      site: "gerardyabut",
      domain: "https://gerardyabut.dev",
      secret: "s3cret",
      path: "/about",
      now,
    });
    expect(url).toMatch(/^https:\/\/gerardyabut\.dev\/api\/draft\?token=/);
    const token = new URL(url!).searchParams.get("token")!;
    expect(
      await verifyPreview("s3cret", token, { site: "gerardyabut", now }),
    ).toEqual({ path: "/about" });
    expect(
      await verifyPreview("s3cret", token, {
        site: "gerardyabut",
        now: now + 10 * 60_000 + 1,
      }),
    ).toBeNull();
  });

  it("is null without a domain or a secret", async () => {
    const base = { site: "a", path: "/", now };
    expect(await previewUrl({ ...base, domain: null, secret: "s" })).toBeNull();
    expect(
      await previewUrl({ ...base, domain: "https://a.dev", secret: undefined }),
    ).toBeNull();
  });
});
