// Block data validation (docs/BLOCK_VALIDATION_PLAN.md), against the
// block configs in code since docs/TYPED_CONFIG_PLAN.md phase 2. The
// messages are the ones editors have seen since block validation shipped.

import { describe, expect, it } from "vitest";
import { cardGrid } from "@/components/blocks/card-grid.config";
import { hero } from "@/components/blocks/hero.config";
import {
  assertValidBlock,
  MAX_BLOCK_DATA_BYTES,
  validateBlockData,
} from "./block-validation";
import { UserError } from "./form-errors";

describe("validateBlockData", () => {
  it("accepts data that matches the block's fields", () => {
    expect(
      validateBlockData(hero, {
        heading: "Hello",
        ctaLabel: "Go",
        ctaHref: "/go",
      }),
    ).toEqual({ ok: true });
    expect(validateBlockData(cardGrid, { cards: [{ title: "One" }] })).toEqual({
      ok: true,
    });
  });

  it("rejects a missing required prop", () => {
    expect(validateBlockData(hero, { subheading: "x" })).toEqual({
      ok: false,
      message: "(root): must have required property 'heading'",
    });
    expect(validateBlockData(cardGrid, { cards: [{}] })).toEqual({
      ok: false,
      message: "cards.0: must have required property 'title'",
    });
  });

  it("rejects a wrong type, with the path to it", () => {
    expect(validateBlockData(cardGrid, { cards: "x" })).toEqual({
      ok: false,
      message: "cards: must be array",
    });
    expect(validateBlockData(cardGrid, { cards: [{ title: 1 }] })).toEqual({
      ok: false,
      message: "cards.0.title: must be string",
    });
    expect(validateBlockData(hero, "x")).toEqual({
      ok: false,
      message: "(root): must be object",
    });
  });

  it("rejects a prop the block doesn't declare, at any level", () => {
    expect(validateBlockData(hero, { heading: "Hi", foo: 1 })).toEqual({
      ok: false,
      message: "foo: is not an allowed property",
    });
    expect(
      validateBlockData(cardGrid, {
        cards: [{ title: "One", onClick: "x" }],
      }),
    ).toEqual({
      ok: false,
      message: "cards.0.onClick: is not an allowed property",
    });
  });

  it("reports every problem, not just the first", () => {
    expect(validateBlockData(hero, { heading: 1, foo: 1, bar: 2 })).toEqual({
      ok: false,
      message:
        "bar: is not an allowed property; foo: is not an allowed property; heading: must be string",
    });
  });

  it("rejects an empty required text prop, as collections do", () => {
    expect(validateBlockData(hero, { heading: "" })).toEqual({
      ok: false,
      message: "heading: must NOT have fewer than 1 characters",
    });
  });

  it("rejects data over the size cap before validating it", () => {
    const big = { heading: "x".repeat(MAX_BLOCK_DATA_BYTES) };

    expect(validateBlockData(hero, big)).toEqual({
      ok: false,
      message: `Block data is too large (max ${MAX_BLOCK_DATA_BYTES / 1024} KB)`,
    });
  });

  it("measures the cap in bytes, not characters", () => {
    // "é" is 2 bytes in UTF-8: under the cap in characters, over it in bytes.
    const heading = "é".repeat(MAX_BLOCK_DATA_BYTES / 2);

    expect(validateBlockData(hero, { heading }).ok).toBe(false);
  });
});

// docs/URL_SAFETY_PLAN.md: the image-url and link-url formats.
describe("validateBlockData URL formats", () => {
  it("accepts site paths, Vercel Blob images and safe links", () => {
    expect(
      validateBlockData(cardGrid, {
        cards: [
          { title: "A", imageUrl: "/a.png" },
          {
            title: "B",
            imageUrl: "https://abc.public.blob.vercel-storage.com/b.png",
          },
        ],
      }),
    ).toEqual({ ok: true });
    for (const ctaHref of ["/go", "#top", "https://example.com"]) {
      expect(
        validateBlockData(hero, { heading: "Hi", ctaLabel: "Go", ctaHref }),
      ).toEqual({ ok: true });
    }
  });

  it("rejects an image from another site, saying what's allowed", () => {
    expect(
      validateBlockData(cardGrid, {
        cards: [{ title: "A", imageUrl: "https://evil.example/a.png" }],
      }),
    ).toEqual({
      ok: false,
      message:
        "cards.0.imageUrl: must be a path on this site (/...) or a Vercel Blob URL from the Media library",
    });
  });

  it("rejects a javascript: link, saying what's allowed", () => {
    expect(
      validateBlockData(hero, {
        heading: "Hi",
        ctaHref: "javascript:alert(1)",
      }),
    ).toEqual({
      ok: false,
      message:
        "ctaHref: must be a path on this site (/...), a #anchor, or an http, https or mailto URL",
    });
  });
});

describe("assertValidBlock", () => {
  it("returns the block's key for valid data", () => {
    expect(assertValidBlock("hero", { heading: "Hi" })).toBe("hero");
  });

  it("throws a readable UserError naming the block for invalid data", () => {
    const run = () => assertValidBlock("hero", { heading: 1, foo: 1 });

    expect(run).toThrow(UserError);
    expect(run).toThrow(
      'Invalid data for "hero": foo: is not an allowed property; heading: must be string',
    );
  });

  it("throws a UserError for a block that doesn't exist", () => {
    const run = () => assertValidBlock("missing-key", { heading: "Hi" });

    expect(run).toThrow(UserError);
    expect(run).toThrow('Unknown component "missing-key"');
  });
});
