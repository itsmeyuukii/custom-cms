// docs/MULTI_SITE_PLAN.md §4: a site's domain is an https origin (or
// http://localhost in development), stored without a trailing slash.

import { describe, expect, it } from "vitest";
import { parseSiteDomain } from "./domain";

describe("parseSiteDomain", () => {
  it.each([
    ["https://example.dev", "https://example.dev"],
    ["https://example.dev/", "https://example.dev"],
    ["  https://My-Site.vercel.app  ", "https://my-site.vercel.app"],
    ["https://example.dev:8443", "https://example.dev:8443"],
  ])("keeps the origin of %j", (input, origin) => {
    expect(parseSiteDomain(input)).toEqual({ ok: true, domain: origin });
  });

  it("clears the domain when the field is empty", () => {
    expect(parseSiteDomain("   ")).toEqual({ ok: true, domain: null });
  });

  it.each([
    "example.dev",
    "ftp://example.dev",
    "http://example.dev",
    "javascript:alert(1)",
    "https://example.dev/blog",
    "https://example.dev?x=1",
    "https://user:pass@example.dev",
  ])("refuses %j", (input) => {
    expect(parseSiteDomain(input)).toEqual({
      ok: false,
      message:
        "Domain must be an https:// address with nothing after the host, e.g. https://example.dev",
    });
  });

  it("takes http://localhost only in development", () => {
    expect(parseSiteDomain("http://localhost:4002", { dev: true })).toEqual({
      ok: true,
      domain: "http://localhost:4002",
    });
    expect(parseSiteDomain("http://localhost:4002").ok).toBe(false);
    expect(parseSiteDomain("http://example.dev", { dev: true }).ok).toBe(false);
  });
});
