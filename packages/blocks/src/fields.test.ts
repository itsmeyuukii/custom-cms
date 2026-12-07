// docs/ADMIN_UI_PLAN.md §3: optional admin hints on any field. They only
// shape the admin form, so stored data and inferred types don't change.

import { describe, expect, expectTypeOf, it } from "vitest";
import { defineBlock } from "./define";
import type { BaseField } from "./fields";
import type { DataOf } from "./infer";

const block = defineBlock({
  key: "hinted",
  name: "Hinted",
  fields: [
    {
      name: "anchor",
      type: "text",
      admin: {
        description: "The id a link like #work jumps to.",
        placeholder: "work",
        position: "sidebar",
        tab: "Settings",
        width: "half",
      },
    },
  ],
});

describe("admin hints", () => {
  it("are kept on the config", () => {
    expect(block.fields[0].admin?.description).toBe(
      "The id a link like #work jumps to.",
    );
  });

  it("are part of every field's type", () => {
    expectTypeOf<BaseField>().toHaveProperty("admin");
    expectTypeOf<NonNullable<BaseField["admin"]>>().toEqualTypeOf<{
      description?: string;
      placeholder?: string;
      position?: "sidebar";
      tab?: string;
      recommendedLength?: number;
      width?: "half";
    }>();
  });

  it("don't change the data type", () => {
    expectTypeOf<DataOf<typeof block.fields>>().toEqualTypeOf<{
      anchor?: string;
    }>();
  });
});
