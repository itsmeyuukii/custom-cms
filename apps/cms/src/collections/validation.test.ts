import { describe, expect, it } from "vitest";
import { posts } from "./posts";
import { validateDocumentData } from "./validation";

describe("validateDocumentData", () => {
  it("accepts matching data and returns it, unknown keys stripped", () => {
    expect(
      validateDocumentData(posts, {
        title: "Hi",
        slug: "hi",
        body: "x",
        extra: 1,
      }),
    ).toEqual({ ok: true, data: { title: "Hi", slug: "hi", body: "x" } });
  });

  it("lists every problem as path: message", () => {
    const result = validateDocumentData(posts, { title: 1, slug: "hi" });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.message.split("; ")).toEqual([
      expect.stringMatching(/^title: /),
      expect.stringMatching(/^body: /),
    ]);
  });

  it("reports a non-object at the root", () => {
    expect(validateDocumentData(posts, "x")).toEqual({
      ok: false,
      message: expect.stringMatching(/^\(root\): /),
    });
  });
});
