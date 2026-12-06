// docs/BLOCK_LIBRARIES_PLAN.md §5: a page block's references, replaced by
// what they point at. Missing targets are null, or dropped from a list.

import { describe, expect, it } from "vitest";
import { defineBlock } from "@/components/blocks/define";
import type { Field } from "./types";
import { replaceReferences, type Resolved } from "./replace";

const image = {
  id: "m1",
  url: "/m1.png",
  alt: "One",
  filename: "m1.png",
  mimeType: "image/png",
  size: 1,
};
const project = { id: "p1", slug: "one", title: "One" };

const resolved: Resolved = {
  document: (collection, id) =>
    collection === "projects" && id === "p1" ? project : undefined,
  media: (id) => (id === "m1" ? image : undefined),
};

const fields = [
  { name: "heading", type: "text" },
  { name: "featured", type: "relationship", to: "projects" },
  { name: "projects", type: "relationship", to: "projects", many: true },
  { name: "photo", type: "upload" },
  {
    name: "items",
    type: "array",
    fields: [{ name: "image", type: "upload" }],
  },
] as const satisfies readonly Field[];

describe("replaceReferences", () => {
  it("replaces ids with what they point at", () => {
    expect(
      replaceReferences(
        fields,
        {
          heading: "Hi",
          featured: "p1",
          projects: ["p1"],
          photo: "m1",
          items: [{ image: "m1" }],
        },
        resolved,
      ),
    ).toEqual({
      heading: "Hi",
      featured: project,
      projects: [project],
      photo: image,
      items: [{ image }],
    });
  });

  it("makes a missing single target null and drops one from a list", () => {
    expect(
      replaceReferences(
        fields,
        { featured: "gone", projects: ["gone", "p1"], photo: "gone" },
        resolved,
      ),
    ).toEqual({ featured: null, projects: [project], photo: null });
  });

  it("keeps relationship ids when asked to resolve images only", () => {
    expect(
      replaceReferences(fields, { featured: "p1", photo: "m1" }, resolved, {
        relationships: false,
      }),
    ).toEqual({ featured: "p1", photo: image });
  });

  it("resolves inside a blocks field's items, through their block", () => {
    const pictured = defineBlock({
      key: "pictured",
      name: "Pictured",
      fields: [{ name: "photo", type: "upload" }],
    });
    expect(
      replaceReferences(
        [{ name: "body", type: "blocks" }],
        { body: [{ component: "pictured", data: { photo: "m1" } }] },
        resolved,
        { blocks: { pictured } },
      ),
    ).toEqual({ body: [{ component: "pictured", data: { photo: image } }] });
  });

  it("leaves data of the wrong shape alone", () => {
    expect(replaceReferences(fields, "nope", resolved)).toBe("nope");
    expect(replaceReferences(fields, { projects: "p1" }, resolved)).toEqual({
      projects: "p1",
    });
  });
});
