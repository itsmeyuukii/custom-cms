// docs/ADMIN_UI_PLAN.md §3 and §6: admin hints place each field: a tab
// ("Content" unless it says otherwise) or the sidebar.

import { describe, expect, it } from "vitest";
import { groupFields } from "./layout";
import type { Field } from "./types";

const names = (fields: readonly Field[]) => fields.map((f) => f.name);

describe("groupFields", () => {
  it("puts everything in Content by default", () => {
    const { tabs, sidebar } = groupFields([
      { name: "a", type: "text" },
      { name: "b", type: "text" },
    ]);
    expect(tabs.map((t) => [t.label, names(t.fields)])).toEqual([
      ["Content", ["a", "b"]],
    ]);
    expect(sidebar).toEqual([]);
  });

  it("makes tabs in order of first use, Content first, and a sidebar", () => {
    const { tabs, sidebar } = groupFields([
      { name: "seo", type: "text", admin: { tab: "SEO" } },
      { name: "title", type: "text" },
      { name: "date", type: "date", admin: { position: "sidebar" } },
      { name: "extra", type: "text", admin: { tab: "More" } },
      { name: "desc", type: "text", admin: { tab: "SEO" } },
    ]);
    expect(tabs.map((t) => [t.label, names(t.fields)])).toEqual([
      ["Content", ["title"]],
      ["SEO", ["seo", "desc"]],
      ["More", ["extra"]],
    ]);
    expect(names(sidebar)).toEqual(["date"]);
  });

  it("has no Content tab when every field is elsewhere", () => {
    const { tabs } = groupFields([
      { name: "seo", type: "text", admin: { tab: "SEO" } },
    ]);
    expect(tabs.map((t) => t.label)).toEqual(["SEO"]);
  });
});
