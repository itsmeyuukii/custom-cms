import { describe, expect, it } from "vitest";
import { isAllowedImageUrl, isBlobUrl, isSafeLinkUrl } from "./url-safety";

const BLOB = "https://abc123.public.blob.vercel-storage.com/photo.png";

describe("isAllowedImageUrl", () => {
  it.each(["/fast.png", "/images/a b.jpg", BLOB])("allows %s", (url) => {
    expect(isAllowedImageUrl(url)).toBe(true);
  });

  it.each([
    ["another site", "https://evil.example/x.png"],
    ["http Blob", "http://abc123.public.blob.vercel-storage.com/x.png"],
    ["the bare suffix as host", "https://public.blob.vercel-storage.com/x.png"],
    [
      "the suffix in the path",
      "https://evil.example/x.public.blob.vercel-storage.com",
    ],
    [
      "the suffix as a subdomain",
      "https://a.public.blob.vercel-storage.com.evil.example/x.png",
    ],
    ["protocol-relative", "//evil.example/x.png"],
    ["backslash host", "/\\evil.example/x.png"],
    ["credentials", "https://user@abc123.public.blob.vercel-storage.com/x.png"],
    ["a data URL", "data:image/png;base64,AAAA"],
    ["javascript", "javascript:alert(1)"],
    ["a relative path", "x.png"],
    ["leading whitespace", " /fast.png"],
    ["empty", ""],
  ])("rejects %s", (_name, url) => {
    expect(isAllowedImageUrl(url)).toBe(false);
  });
});

describe("isSafeLinkUrl", () => {
  it.each([
    "/start",
    "/",
    "#contact",
    "https://example.com/a?b=c",
    "http://example.com",
    "mailto:hello@example.com",
    BLOB,
  ])("allows %s", (url) => {
    expect(isSafeLinkUrl(url)).toBe(true);
  });

  it.each([
    ["javascript", "javascript:alert(1)"],
    ["mixed-case javascript", "JaVaScRiPt:alert(1)"],
    ["a tab before javascript", "\tjavascript:alert(1)"],
    ["a tab inside javascript", "java\tscript:alert(1)"],
    ["a newline inside javascript", "java\nscript:alert(1)"],
    ["a leading space", " javascript:alert(1)"],
    ["vbscript", "vbscript:msgbox(1)"],
    ["a data URL", "data:text/html,<script>alert(1)</script>"],
    ["protocol-relative", "//evil.example"],
    ["backslash host", "/\\evil.example"],
    ["a bare word", "start"],
    ["trailing whitespace", "/start "],
    ["empty", ""],
  ])("rejects %s", (_name, url) => {
    expect(isSafeLinkUrl(url)).toBe(false);
  });
});

// docs/UPLOAD_REFERENCES_PLAN.md §3: deleting media only asks Vercel Blob
// to delete files that live there, never a path on this site.
describe("isBlobUrl", () => {
  it("accepts an https URL on Vercel Blob", () => {
    expect(isBlobUrl(BLOB)).toBe(true);
  });

  it.each([
    ["a path on this site", "/next.svg"],
    ["another site", "https://example.com/photo.png"],
    [
      "a lookalike host",
      "https://public.blob.vercel-storage.com.evil.example/x",
    ],
    ["http", "http://abc123.public.blob.vercel-storage.com/photo.png"],
    ["not a URL", "photo.png"],
  ])("rejects %s", (_name, url) => {
    expect(isBlobUrl(url)).toBe(false);
  });
});
