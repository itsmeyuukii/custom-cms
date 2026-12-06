// docs/BLOCK_LIBRARIES_PLAN.md §5: components receive a page's blocks
// with references resolved, so their props are typed from that shape.
// Type assertions are checked by `npm run typecheck`.

import { describe, expectTypeOf, it } from "vitest";
import { defineBlock, defineLibrary } from "./define";
import type {
  ResolvedDocument,
  ResolvedImage,
  ResolvedProps,
} from "./resolved";

const gallery = defineBlock({
  key: "gallery",
  name: "Gallery",
  fields: [
    { name: "heading", type: "text", required: true },
    { name: "cover", type: "upload" },
    { name: "lead", type: "relationship", to: "projects" },
    { name: "projects", type: "relationship", to: "projects", many: true },
    {
      name: "slides",
      type: "array",
      fields: [{ name: "image", type: "upload", required: true }],
    },
  ],
});

type Project = ResolvedDocument & { title: string };

describe("ResolvedProps", () => {
  it("types references as what the API resolves them to", () => {
    expectTypeOf<ResolvedProps<typeof gallery>>().toEqualTypeOf<{
      heading: string;
      cover?: ResolvedImage | null;
      lead?: ResolvedDocument | null;
      projects?: ResolvedDocument[];
      slides?: { image: ResolvedImage | null }[];
    }>();
  });

  it("uses a library's own type for a collection it names", () => {
    expectTypeOf<
      ResolvedProps<typeof gallery, { projects: Project }>["projects"]
    >().toEqualTypeOf<Project[] | undefined>();
  });

  it("checks a library's components against resolved props", () => {
    defineLibrary<{ gallery: typeof gallery }, { projects: Project }>({
      name: "test",
      configs: { gallery },
      components: {
        gallery: ({ projects }) => projects?.map((p) => p.title).join(),
      },
    });
  });
});
