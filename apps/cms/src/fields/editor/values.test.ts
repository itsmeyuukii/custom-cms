// docs/ADMIN_UI_PLAN.md §4: the editor keeps typed values, and submits
// them cleaned the way parseFormData cleans a plain form (trimmed text,
// empty values left out), so the server sees the same shape either way.

import { describe, expect, it } from "vitest";
import type { Field } from "../types";
import { cleanData, moveItem, rowLabel } from "./values";

const link = [
  { name: "label", type: "text", required: true },
  { name: "href", type: "text" },
] as const satisfies readonly Field[];

const fields = [
  { name: "title", type: "text" },
  { name: "count", type: "number" },
  { name: "live", type: "boolean" },
  { name: "tags", type: "select", many: true, options: [] },
  { name: "links", type: "array", fields: link },
  { name: "body", type: "blocks" },
] as const satisfies readonly Field[];

const blocks = {
  hero: { fields: [{ name: "heading", type: "text" }] as const },
};

describe("cleanData", () => {
  it("trims text and leaves empty values out", () => {
    expect(
      cleanData(fields, { title: "  Hi ", count: "", tags: [] }, blocks),
    ).toEqual({ title: "Hi" });
  });

  it("turns numeric text into numbers and keeps booleans", () => {
    expect(cleanData(fields, { count: "3", live: false }, blocks)).toEqual({
      count: 3,
      live: false,
    });
  });

  it("cleans array rows and drops empty ones", () => {
    expect(
      cleanData(
        fields,
        {
          links: [
            { label: " Work ", href: "" },
            { label: "", href: "" },
          ],
        },
        blocks,
      ),
    ).toEqual({ links: [{ label: "Work" }] });
  });

  it("cleans each block's data through its own fields", () => {
    expect(
      cleanData(
        fields,
        {
          body: [{ component: "hero", data: { heading: " Hello ", stray: 1 } }],
        },
        blocks,
      ),
    ).toEqual({ body: [{ component: "hero", data: { heading: "Hello" } }] });
  });
});

describe("rowLabel", () => {
  it("names a row by its first text value", () => {
    expect(rowLabel(link, { label: "Work", href: "#work" }, "Item 1")).toBe(
      "Work",
    );
    expect(rowLabel(link, { href: "" }, "Item 2")).toBe("Item 2");
  });
});

describe("moveItem", () => {
  it("moves an item and leaves the list it was given alone", () => {
    const list = ["a", "b", "c"];
    expect(moveItem(list, 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(list, 2, 1)).toEqual(["a", "c", "b"]);
    expect(list).toEqual(["a", "b", "c"]);
  });
});
