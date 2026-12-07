// docs/SITE_PREVIEW_PLAN.md §2: the draft endpoint a site reads in Draft
// Mode. It fails closed without the site's preview secret, serves a page
// in any status from its newest draft, and resolves related documents
// from their drafts too.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defineBlock } from "@/components/blocks/define";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { defineSite } from "./define";
import {
  previewDocumentResponse,
  previewPageResponse,
  previewSecretEnv,
} from "./preview-api";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const showcase = defineBlock({
  key: "showcase",
  name: "Showcase",
  fields: [
    { name: "heading", type: "text" },
    { name: "projects", type: "relationship", to: "projects", many: true },
  ],
});
const blocks = { showcase };

const secret = `secret-${randomUUID()}`;
let a = { id: "", slug: "" };
let b = { id: "", slug: "" };
let sites: Record<string, ReturnType<typeof defineSite>> = {};
const made = {
  user: "",
  component: "",
  project: "",
  archived: "",
  media: "",
};
const draftSlug = `draft-${randomUUID().slice(0, 8)}`;
const liveSlug = `live-${randomUUID().slice(0, 8)}`;

function request(token?: string) {
  return new Request("http://cms.test/preview", {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

async function body(response: Response) {
  return { status: response.status, json: await response.json() };
}

beforeAll(async () => {
  a = await createSite();
  b = await createSite();
  const site = (slug: string) =>
    defineSite({ slug, name: slug, collections: ["projects"] });
  sites = { [a.slug]: site(a.slug), [b.slug]: site(b.slug) };
  process.env[previewSecretEnv(a.slug)] = secret;

  made.user = (
    await prisma.user.create({
      data: { email: `preview-${randomUUID()}@test.invalid` },
    })
  ).id;
  made.media = (
    await prisma.media.create({
      data: {
        filename: "share.png",
        url: `https://example.invalid/${randomUUID()}.png`,
        mimeType: "image/png",
        size: 1,
        uploaderId: made.user,
      },
    })
  ).id;
  made.component = (
    await prisma.component.create({
      data: { key: `showcase-${randomUUID()}`, name: "Showcase" },
    })
  ).id;
  const key = (
    await prisma.component.findUniqueOrThrow({
      where: { id: made.component },
    })
  ).key;
  blocksByKey = { [key]: showcase };
  componentKey = key;

  // A project never published, with a newer draft.
  const project = await prisma.document.create({
    data: {
      siteId: a.id,
      collection: "projects",
      slug: `p-${randomUUID()}`,
      status: "DRAFT",
      data: { title: "Saved", slug: "p", description: "saved" },
    },
  });
  made.project = project.id;
  await prisma.version.create({
    data: {
      documentId: project.id,
      kind: "DRAFT",
      snapshot: { title: "Drafted", slug: "p", description: "drafted" },
    },
  });
  made.archived = (
    await prisma.document.create({
      data: {
        siteId: a.id,
        collection: "projects",
        slug: `p-${randomUUID()}`,
        status: "ARCHIVED",
        data: { title: "Gone", slug: "g", description: "gone" },
      },
    })
  ).id;

  // A page never published, whose newest draft differs from its rows.
  const draftPage = await prisma.page.create({
    data: {
      siteId: a.id,
      slug: draftSlug,
      title: "Saved title",
      authorId: made.user,
      blocks: {
        create: {
          order: 0,
          componentId: made.component,
          data: { heading: "Saved block" },
        },
      },
    },
  });
  await prisma.version.create({
    data: {
      pageId: draftPage.id,
      kind: "DRAFT",
      snapshot: {
        title: "Drafted title",
        slug: draftSlug,
        seoTitle: "",
        seoDesc: "",
        seoImage: made.media,
        noindex: true,
        blocks: [
          {
            component: key,
            data: { heading: "Drafted block", projects: [project.id] },
          },
          { component: key, data: { heading: "Hidden" }, hidden: true },
        ],
      },
    },
  });

  // A published page without drafts: served from its rows.
  await prisma.page.create({
    data: {
      siteId: a.id,
      slug: liveSlug,
      title: "Live title",
      status: "PUBLISHED",
      authorId: made.user,
      blocks: {
        create: [
          {
            order: 0,
            componentId: made.component,
            data: { heading: "Live block", projects: [made.archived] },
          },
          {
            order: 1,
            componentId: made.component,
            data: { heading: "Hidden row" },
            hidden: true,
          },
        ],
      },
    },
  });
});

let blocksByKey: Record<string, typeof showcase> = {};
let componentKey = "";

afterAll(async () => {
  delete process.env[previewSecretEnv(a.slug)];
  await deleteSites([a.id, b.id]);
  await prisma.component.delete({ where: { id: made.component } });
  await prisma.media.delete({ where: { id: made.media } });
  await prisma.user.delete({ where: { id: made.user } });
});

const get = (site: string, slug: string, token?: string) =>
  previewPageResponse(site, slug, request(token), {
    sites,
    blocks: blocksByKey,
  });

describe("preview page API", () => {
  it("refuses a missing or wrong secret, and a site without one", async () => {
    for (const response of [
      await get(a.slug, draftSlug),
      await get(a.slug, draftSlug, "wrong"),
      await get(b.slug, draftSlug, secret),
    ]) {
      expect(await body(response)).toEqual({
        status: 401,
        json: {
          error: {
            code: "UNAUTHORIZED",
            message: "A valid preview secret is required",
          },
        },
      });
    }
  });

  it("serves a draft page's newest draft, without hidden blocks", async () => {
    const response = await get(a.slug, draftSlug, secret);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const { status, json } = await body(response);
    expect(status).toBe(200);
    expect(json.data.title).toBe("Drafted title");
    expect(json.data.blocks).toHaveLength(1);
    expect(json.data.blocks[0].component.key).toBe(componentKey);
    expect(json.data.blocks[0].data.heading).toBe("Drafted block");
  });

  // docs/SEO_PLAN.md §1: the draft's SEO fields, its share image resolved.
  it("serves the draft's SEO fields", async () => {
    const { json } = await body(await get(a.slug, draftSlug, secret));
    expect(json.data).toMatchObject({
      noindex: true,
      canonical: null,
      seoImage: { id: made.media, filename: "share.png" },
    });
    expect(json.data).not.toHaveProperty("seoImageId");
  });

  it("resolves related documents from their drafts, in any live status", async () => {
    const { json } = await body(await get(a.slug, draftSlug, secret));
    expect(json.data.blocks[0].data.projects).toEqual([
      expect.objectContaining({ id: made.project, title: "Drafted" }),
    ]);
  });

  it("serves a page without drafts from its rows, archived projects left out", async () => {
    const { status, json } = await body(await get(a.slug, liveSlug, secret));
    expect(status).toBe(200);
    expect(json.data.title).toBe("Live title");
    expect(
      json.data.blocks.map((block: { data: { heading: string } }) => [
        block.data.heading,
      ]),
    ).toEqual([["Live block"]]);
    expect(json.data.blocks[0].data.projects).toEqual([]);
  });

  it("is a 404 for a page that doesn't exist", async () => {
    expect((await get(a.slug, "nope", secret)).status).toBe(404);
  });
});

// docs/BLOG_PLAN.md §4: a document's newest draft, for a site in Draft
// Mode (a post on /blog/<slug>), by its current slug or its draft's.
describe("preview document API", () => {
  const tag = randomUUID().slice(0, 8);
  const slugs = {
    fresh: `fresh-${tag}`,
    live: `live-doc-${tag}`,
    renamed: `renamed-${tag}`,
    archived: `archived-${tag}`,
  };

  beforeAll(async () => {
    // Never published, with a newer draft holding an image.
    const fresh = await prisma.document.create({
      data: {
        siteId: a.id,
        collection: "projects",
        slug: slugs.fresh,
        data: { title: "Saved", slug: slugs.fresh, description: "x" },
      },
    });
    await prisma.version.create({
      data: {
        documentId: fresh.id,
        kind: "DRAFT",
        snapshot: {
          title: "Drafted doc",
          slug: slugs.fresh,
          description: "x",
          image: made.media,
        },
      },
    });
    // Published, with a draft that renames it.
    const live = await prisma.document.create({
      data: {
        siteId: a.id,
        collection: "projects",
        slug: slugs.live,
        status: "PUBLISHED",
        data: { title: "Live doc", slug: slugs.live, description: "x" },
      },
    });
    await prisma.version.create({
      data: {
        documentId: live.id,
        kind: "DRAFT",
        snapshot: {
          title: "Renamed doc",
          slug: slugs.renamed,
          description: "x",
        },
      },
    });
    await prisma.document.create({
      data: {
        siteId: a.id,
        collection: "projects",
        slug: slugs.archived,
        status: "ARCHIVED",
        data: { title: "Gone", slug: slugs.archived, description: "x" },
      },
    });
  });

  const getDoc = (
    site: string,
    collection: string,
    slug: string,
    token?: string,
    query = "",
  ) =>
    previewDocumentResponse(
      site,
      collection,
      slug,
      new Request(`http://cms.test/preview${query}`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      }),
      { sites },
    );

  it("refuses a missing or wrong secret, and a site without one", async () => {
    for (const response of [
      await getDoc(a.slug, "projects", slugs.fresh),
      await getDoc(a.slug, "projects", slugs.fresh, "wrong"),
      await getDoc(b.slug, "projects", slugs.fresh, secret),
    ]) {
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("serves a never-published document's newest draft, populated", async () => {
    const response = await getDoc(
      a.slug,
      "projects",
      slugs.fresh,
      secret,
      "?populate=image",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    const { status, json } = await body(response);
    expect(status).toBe(200);
    expect(json.data).toMatchObject({
      title: "Drafted doc",
      slug: slugs.fresh,
      status: "DRAFT",
      image: { id: made.media, filename: "share.png" },
    });
  });

  it("finds a draft by its new slug, and by the document's current one", async () => {
    for (const slug of [slugs.renamed, slugs.live]) {
      const { status, json } = await body(
        await getDoc(a.slug, "projects", slug, secret),
      );
      expect(status).toBe(200);
      expect(json.data).toMatchObject({
        title: "Renamed doc",
        slug: slugs.renamed,
      });
    }
  });

  it("is a 404 for an archived or missing document, or another collection", async () => {
    for (const [collection, slug] of [
      ["projects", slugs.archived],
      ["projects", "nope"],
      ["posts", slugs.fresh],
    ]) {
      expect((await getDoc(a.slug, collection, slug, secret)).status).toBe(404);
    }
  });

  it("refuses an unknown populate field", async () => {
    expect(
      (await getDoc(a.slug, "projects", slugs.fresh, secret, "?populate=nope"))
        .status,
    ).toBe(400);
  });
});
