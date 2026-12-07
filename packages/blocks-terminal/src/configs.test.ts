// docs/TERMINAL_BLOCKS_PLAN.md §1: the library's blocks, keyed with its
// prefix so they can't collide with another library's.

import { mergeConfigs } from "@custom-cms/blocks";
import { coreConfigs } from "@custom-cms/blocks-core";
import { describe, expect, it } from "vitest";
import { terminalConfigs, terminalKeys } from "./index";

describe("terminal configs", () => {
  it("registers every block under its own prefixed key", () => {
    expect(terminalKeys).toEqual([
      "terminal-boot",
      "terminal-nav",
      "terminal-profile",
      "terminal-bio",
      "terminal-principles",
      "terminal-stats",
      "terminal-timeline",
      "terminal-projects",
      "terminal-opensource",
      "terminal-contact",
    ]);
    for (const [key, config] of Object.entries(terminalConfigs)) {
      expect(config.key).toBe(key);
    }
  });

  it("merges with the core library", () => {
    expect(Object.keys(mergeConfigs(coreConfigs, terminalConfigs))).toEqual([
      ...Object.keys(coreConfigs),
      ...terminalKeys,
    ]);
  });
});
