// docs/BLOCK_LIBRARIES_PLAN.md §1: a block library pairs configs with
// components, and libraries merge into one registry without sharing a key.

import { describe, expect, expectTypeOf, it } from "vitest";
import { defineBlock, defineLibrary, mergeConfigs } from "./define";

const quote = defineBlock({
  key: "quote",
  name: "Quote",
  fields: [{ name: "text", type: "text", required: true }],
});
const banner = defineBlock({
  key: "banner",
  name: "Banner",
  fields: [{ name: "title", type: "text" }],
});

describe("defineLibrary", () => {
  it("lists its block keys", () => {
    const library = defineLibrary({
      name: "test",
      configs: { quote },
      components: { quote: ({ text }) => text },
    });
    expect(library.keys).toEqual(["quote"]);
    expectTypeOf(library.keys).toEqualTypeOf<"quote"[]>();
  });
});

describe("mergeConfigs", () => {
  it("merges several libraries' configs into one map", () => {
    const merged = mergeConfigs({ quote }, { banner });
    expect(Object.keys(merged)).toEqual(["quote", "banner"]);
    expectTypeOf<keyof typeof merged>().toEqualTypeOf<"quote" | "banner">();
  });

  it("refuses a key used by two libraries", () => {
    expect(() => mergeConfigs({ quote }, { quote })).toThrow(
      'Block key "quote" is in more than one library',
    );
  });
});
