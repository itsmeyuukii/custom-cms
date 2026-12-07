// docs/TYPED_CONFIG_PLAN.md §3: blocks are defined in code, and their
// props are inferred from the config. Type assertions are checked by
// `npm run typecheck`.

import { describe, expect, expectTypeOf, it } from "vitest";
import { cardGrid } from "@custom-cms/blocks-core";
import {
  blockConfigs,
  isBlockKey,
  type BlockKey,
  type BlockProps,
} from "./configs";
import { hero } from "@custom-cms/blocks-core";

describe("block configs", () => {
  it("registers every block by its own key", () => {
    for (const [key, config] of Object.entries(blockConfigs)) {
      expect(config.key).toBe(key);
    }
    expectTypeOf<BlockKey>().toEqualTypeOf<
      | "hero"
      | "card-grid"
      | "gerardyabut-hero"
      | "gerardyabut-projects"
      | "gerardyabut-services"
      | "gerardyabut-about"
      | "gerardyabut-contact"
      | "terminal-boot"
      | "terminal-nav"
      | "terminal-profile"
      | "terminal-bio"
      | "terminal-principles"
      | "terminal-stats"
      | "terminal-timeline"
      | "terminal-projects"
      | "terminal-opensource"
      | "terminal-contact"
    >();
  });

  it("infers Hero's props from its fields", () => {
    expectTypeOf<BlockProps<typeof hero>>().toEqualTypeOf<{
      heading: string;
      subheading?: string;
      ctaLabel?: string;
      ctaHref?: string;
    }>();
  });

  it("infers CardGrid's props from its fields", () => {
    expectTypeOf<BlockProps<typeof cardGrid>>().toEqualTypeOf<{
      cards?: { title: string; description?: string; imageUrl?: string }[];
    }>();
  });
});

describe("isBlockKey", () => {
  it("is true only for registered keys", () => {
    expect(isBlockKey("hero")).toBe(true);
    expect(isBlockKey("card-grid")).toBe(true);
    expect(isBlockKey("terminal-profile")).toBe(true);
    expect(isBlockKey("nope")).toBe(false);
    // Not fooled by keys every object has.
    expect(isBlockKey("toString")).toBe(false);
  });
});
