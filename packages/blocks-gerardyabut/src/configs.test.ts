// docs/BLOCK_LIBRARIES_PLAN.md §3: the library's blocks, keyed with its
// prefix so they can't collide with another library's.

import { mergeConfigs } from "@custom-cms/blocks";
import { coreConfigs } from "@custom-cms/blocks-core";
import { describe, expect, it } from "vitest";
import { gerardyabutConfigs, gerardyabutKeys } from "./index";

describe("gerardyabut configs", () => {
  it("registers every block under its own prefixed key", () => {
    expect(gerardyabutKeys).toEqual([
      "gerardyabut-hero",
      "gerardyabut-projects",
      "gerardyabut-services",
      "gerardyabut-about",
      "gerardyabut-contact",
    ]);
    for (const [key, config] of Object.entries(gerardyabutConfigs)) {
      expect(config.key).toBe(key);
    }
  });

  it("merges with the core library", () => {
    expect(
      Object.keys(mergeConfigs(coreConfigs, gerardyabutConfigs)),
    ).toHaveLength(7);
  });
});
