// docs/ADMIN_UI_PLAN.md §5: a draft can be unfinished, so `required` is
// relaxed, at every depth. Everything else (types, formats, closed block
// data, sizes) is checked as strictly as a publish.

import { describe, expect, it } from "vitest";
import { blockConfigs } from "@/components/blocks/configs";
import { validateDocumentData } from "@/collections/validation";
import { posts } from "@/collections/posts";
import { validateBlockData } from "./validation";

describe("draft validation", () => {
  it("lets a block leave required fields empty", () => {
    expect(validateBlockData(blockConfigs.hero, {}).ok).toBe(false);
    expect(validateBlockData(blockConfigs.hero, {}, { draft: true })).toEqual({
      ok: true,
    });
    expect(
      validateBlockData(
        blockConfigs["card-grid"],
        { cards: [{ description: "no title yet" }] },
        { draft: true },
      ),
    ).toEqual({ ok: true });
  });

  it("still checks everything but required", () => {
    expect(
      validateBlockData(
        blockConfigs.hero,
        { ctaHref: "javascript:alert(1)" },
        { draft: true },
      ),
    ).toMatchObject({ ok: false, message: expect.stringMatching(/^ctaHref:/) });
    expect(
      validateBlockData(blockConfigs.hero, { onClick: "x" }, { draft: true }),
    ).toEqual({ ok: false, message: "onClick: is not an allowed property" });
  });

  it("lets a document leave required fields empty, blocks inside too", () => {
    expect(validateDocumentData(posts, {}).ok).toBe(false);
    expect(validateDocumentData(posts, {}, { draft: true }).ok).toBe(true);
    expect(validateDocumentData(posts, { title: 1 }, { draft: true }).ok).toBe(
      false,
    );
  });
});
