// docs/ADMIN_UI_PLAN.md §4: the field editor edits relationships and
// uploads at any depth (array rows, blocks), so it needs their choices
// too: by target collection, and images including the ones nested data
// already uses.

import { randomUUID } from "node:crypto";
import type { Site } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Field } from "@/fields/types";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { editorOptions } from "./options";

let site: Site;
let user = "";
let project = "";
let oldImage = "";
const tag = randomUUID().slice(0, 8);

const blocks = {
  showcase: {
    fields: [
      { name: "projects", type: "relationship", to: "projects", many: true },
      { name: "cover", type: "upload" },
    ],
  },
} as const;

const fields = [
  {
    name: "items",
    type: "array",
    fields: [{ name: "category", type: "relationship", to: "categories" }],
  },
  { name: "body", type: "blocks", allow: ["showcase"] },
] as const satisfies readonly Field[];

beforeAll(async () => {
  site = await createSite();
  user = (
    await prisma.user.create({
      data: { email: `editor-options-${tag}@test.invalid` },
    })
  ).id;
  project = (
    await prisma.document.create({
      data: {
        collection: "projects",
        slug: `p-${tag}`,
        data: { title: `Project ${tag}`, description: "x" },
        siteId: site.id,
      },
    })
  ).id;
  // Old enough to fall outside the newest few.
  oldImage = (
    await prisma.media.create({
      data: {
        filename: `old-${tag}.png`,
        url: `https://example.invalid/old-${tag}.png`,
        mimeType: "image/png",
        size: 1,
        uploaderId: user,
        createdAt: new Date(Date.UTC(1990, 0, 1)),
      },
    })
  ).id;
});

afterAll(async () => {
  await deleteSites([site.id]);
  await prisma.media.deleteMany({ where: { uploaderId: user } });
  await prisma.user.delete({ where: { id: user } });
});

describe("editorOptions", () => {
  it("offers documents for relationships inside arrays and blocks, by collection", async () => {
    const options = await editorOptions(fields, site.id, {}, { blocks });
    expect(Object.keys(options.relationships).sort()).toEqual([
      "categories",
      "projects",
    ]);
    expect(options.relationships.projects).toEqual([
      { id: project, title: `Project ${tag}`, status: "DRAFT" },
    ]);
  });

  it("offers images, plus one nested data already uses", async () => {
    const options = await editorOptions(
      fields,
      site.id,
      { body: [{ component: "showcase", data: { cover: oldImage } }] },
      { blocks, mediaLimit: 1 },
    );
    expect(options.media.map((m) => m.id)).toContain(oldImage);
  });

  it("loads no images when no field can hold one", async () => {
    const options = await editorOptions(
      [{ name: "title", type: "text" }],
      site.id,
      {},
      { blocks },
    );
    expect(options).toEqual({ relationships: {}, media: [] });
  });
});
