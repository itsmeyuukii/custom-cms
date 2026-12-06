// docs/BLOCK_LIBRARIES_PLAN.md §5: the public page API resolves the
// references inside its blocks: projects (published, on the same site)
// with their own images, and images. One request renders a page.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defineBlock } from "@/components/blocks/define";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { pageResponse } from "./api";
import { defineSite } from "./define";

// access.ts imports the NextAuth config; public reads need no session.
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const showcase = defineBlock({
  key: "showcase",
  name: "Showcase",
  fields: [
    { name: "projects", type: "relationship", to: "projects", many: true },
    { name: "lead", type: "relationship", to: "projects" },
    { name: "photo", type: "upload" },
  ],
});
const blocks = { showcase };

let a = { id: "", slug: "" };
let b = { id: "", slug: "" };
let sites: Record<string, ReturnType<typeof defineSite>> = {};
const made = { user: "", component: "", image: "", cover: "" };
const ids = { published: "", draft: "", otherSite: "" };
const slug = `showcase-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  a = await createSite();
  b = await createSite();
  sites = {
    [a.slug]: defineSite({
      slug: a.slug,
      name: "A",
      collections: ["projects"],
    }),
  };
  made.user = (
    await prisma.user.create({
      data: { email: `resolve-${randomUUID()}@test.invalid` },
    })
  ).id;
  const media = (name: string) =>
    prisma.media.create({
      data: {
        filename: `${name}.png`,
        url: `/test-${randomUUID()}.png`,
        mimeType: "image/png",
        size: 1,
        alt: name,
        uploaderId: made.user,
      },
    });
  made.image = (await media("photo")).id;
  made.cover = (await media("cover")).id;

  const project = (siteId: string, status: "PUBLISHED" | "DRAFT") => {
    const s = `p-${randomUUID()}`;
    return prisma.document.create({
      data: {
        siteId,
        collection: "projects",
        slug: s,
        status,
        data: { title: s, slug: s, description: "x", image: made.cover },
      },
    });
  };
  ids.published = (await project(a.id, "PUBLISHED")).id;
  ids.draft = (await project(a.id, "DRAFT")).id;
  ids.otherSite = (await project(b.id, "PUBLISHED")).id;

  made.component = (
    await prisma.component.create({
      data: { key: `showcase-${randomUUID()}`, name: "Showcase" },
    })
  ).id;
  await prisma.page.create({
    data: {
      siteId: a.id,
      slug,
      title: "Showcase",
      status: "PUBLISHED",
      authorId: made.user,
      blocks: {
        create: {
          order: 0,
          componentId: made.component,
          data: {
            projects: [ids.draft, ids.published, ids.otherSite],
            lead: ids.otherSite,
            photo: made.image,
          },
        },
      },
    },
  });
});

afterAll(async () => {
  await deleteSites([a.id, b.id]);
  await prisma.component.delete({ where: { id: made.component } });
  await prisma.media.deleteMany({ where: { uploaderId: made.user } });
  await prisma.user.delete({ where: { id: made.user } });
});

async function showcaseData() {
  // The test block is registered under the stored component's key.
  const key = (
    await prisma.component.findUniqueOrThrow({
      where: { id: made.component },
    })
  ).key;
  const response = await pageResponse(a.slug, slug, {
    sites,
    blocks: { [key]: blocks.showcase },
  });
  expect(response.status).toBe(200);
  return (await response.json()).data.blocks[0].data;
}

describe("resolved page blocks", () => {
  it("replaces a project id with the published project and its image", async () => {
    const data = await showcaseData();
    expect(data.projects).toHaveLength(1);
    expect(data.projects[0]).toMatchObject({
      id: ids.published,
      description: "x",
      image: { id: made.cover, alt: "cover", mimeType: "image/png" },
    });
  });

  it("drops a draft or another site's project, and nulls a single one", async () => {
    const data = await showcaseData();
    expect(data.projects.map((p: { id: string }) => p.id)).toEqual([
      ids.published,
    ]);
    expect(data.lead).toBeNull();
  });

  it("replaces an image id with the image", async () => {
    expect((await showcaseData()).photo).toMatchObject({
      id: made.image,
      alt: "photo",
      filename: "photo.png",
    });
  });
});
