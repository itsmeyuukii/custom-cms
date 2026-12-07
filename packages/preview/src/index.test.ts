// docs/SITE_PREVIEW_PLAN.md §1: the link the CMS hands an editor's
// browser, checked by the site before it turns on Draft Mode.

import { describe, expect, it } from "vitest";
import {
  constantTimeEqual,
  safePreviewPath,
  signPreview,
  verifyPreview,
} from "./index";

const secret = "s3cret-for-tests";
const now = 1_800_000_000_000;
const exp = now + 60_000;

describe("signPreview / verifyPreview", () => {
  it("round-trips a path for its site", async () => {
    const token = await signPreview(secret, { site: "a", path: "/x", exp });
    expect(await verifyPreview(secret, token, { site: "a", now })).toEqual({
      path: "/x",
    });
  });

  it("refuses another secret, another site, or an expired link", async () => {
    const token = await signPreview(secret, { site: "a", path: "/x", exp });
    expect(await verifyPreview("other", token, { site: "a", now })).toBeNull();
    expect(await verifyPreview(secret, token, { site: "b", now })).toBeNull();
    expect(
      await verifyPreview(secret, token, { site: "a", now: exp + 1 }),
    ).toBeNull();
  });

  it("refuses a tampered payload or a malformed token", async () => {
    const token = await signPreview(secret, { site: "a", path: "/x", exp });
    const [, signature] = token.split(".");
    const forged = `${Buffer.from(
      JSON.stringify({ site: "a", path: "/admin", exp }),
    ).toString("base64url")}.${signature}`;
    expect(await verifyPreview(secret, forged, { site: "a", now })).toBeNull();
    for (const bad of ["", "abc", "a.b.c", ".", "x.y"]) {
      expect(await verifyPreview(secret, bad, { site: "a", now })).toBeNull();
    }
  });

  it("refuses to sign or accept an unsafe path", async () => {
    await expect(
      signPreview(secret, { site: "a", path: "//evil.example", exp }),
    ).rejects.toThrow();
  });

  it("refuses an empty secret", async () => {
    await expect(
      signPreview("", { site: "a", path: "/", exp }),
    ).rejects.toThrow();
    expect(await verifyPreview("", "a.b", { site: "a", now })).toBeNull();
  });
});

describe("safePreviewPath", () => {
  it("keeps plain paths on the same site", () => {
    expect(safePreviewPath("/")).toBe("/");
    expect(safePreviewPath("/about")).toBe("/about");
    expect(safePreviewPath("/work/alpha")).toBe("/work/alpha");
  });

  it("refuses anything that could leave the site", () => {
    for (const path of [
      "",
      "about",
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
      "/a\nb",
      "javascript:alert(1)",
    ]) {
      expect(safePreviewPath(path), path).toBeNull();
    }
  });
});

describe("constantTimeEqual", () => {
  it("compares strings", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
  });
});
