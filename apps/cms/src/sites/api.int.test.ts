// docs/MULTI_SITE_PLAN.md §5: the public API names the site in the path
// and only ever answers with that site's published content. An unknown
// site is SITE_NOT_FOUND; a collection the site doesn't have looks
// exactly like an unknown one.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import {
  documentResponse,
  documentsListResponse,
  pageResponse,
  pagesListResponse,
  siteResponse,
} from "./api";
import { defineSite } from "./define";

// access.ts imports the NextAuth config; public reads need no session.
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const tag = randomUUID().slice(0, 8);
let a = { id: "", slug: "" };
let b = { id: "", slug: "" };
let sites: Record<string, ReturnType<typeof defineSite>> = {};
let authorId = "";
let mediaId = "";

const request = (query = "") => new Request(`http://cms.test/x${query}`);
async function body(response: Response) {
  return { status: response.status, json: await response.json() };
}

beforeAll(async () => {
  a = await createSite();
  b = await createSite();
  sites = {
    [a.slug]: defineSite({
      slug: a.slug,
      name: "A",
      collections: ["posts"],
      settings: [{ name: "email", type: "text" }],
    }),
    [b.slug]: defineSite({
      slug: b.slug,
      name: "B",
      collections: ["posts", "categories"],
    }),
    // Registered but never written to: no Site row.
    [`unwritten-${tag}`]: defineSite({
      slug: `unwritten-${tag}`,
      name: "Unwritten",
      collections: ["posts"],
    }),
  };
  await prisma.site.update({
    where: { id: a.id },
    data: { domain: "https://a.example.dev", settings: { email: "a@x.dev" } },
  });
  authorId = (
    await prisma.user.create({ data: { email: `api-${tag}@test.invalid` } })
  ).id;

  for (const site of [a, b]) {
    await prisma.page.create({
      data: {
        siteId: site.id,
        slug: `home-${tag}`,
        title: `Home of ${site.slug}`,
        status: "PUBLISHED",
        authorId,
      },
    });
  }
  await prisma.page.create({
    data: {
      siteId: a.id,
      slug: `only-a-${tag}`,
      title: "Only on A",
      status: "PUBLISHED",
      authorId,
    },
  });
  mediaId = (
    await prisma.media.create({
      data: {
        filename: `share-${tag}.png`,
        url: `https://example.invalid/share-${tag}.png`,
        mimeType: "image/png",
        size: 1,
        alt: "Share",
        uploaderId: authorId,
      },
    })
  ).id;
  await prisma.page.create({
    data: {
      siteId: a.id,
      slug: `shared-${tag}`,
      title: "Shared",
      status: "PUBLISHED",
      authorId,
      seoTitle: "Search title",
      seoImageId: mediaId,
      noindex: true,
      canonical: "https://example.dev/shared",
    },
  });
  await prisma.document.create({
    data: {
      siteId: a.id,
      collection: "posts",
      slug: `post-${tag}`,
      status: "PUBLISHED",
      data: { title: "A's post", slug: `post-${tag}`, body: "x" },
    },
  });
});

afterAll(async () => {
  await deleteSites([a.id, b.id]);
  await prisma.media.delete({ where: { id: mediaId } });
  await prisma.user.delete({ where: { id: authorId } });
});

describe("pages", () => {
  it("serves a page under its own site only", async () => {
    const onA = await body(
      await pageResponse(a.slug, `only-a-${tag}`, { sites }),
    );
    expect(onA.status).toBe(200);
    expect(onA.json.data.title).toBe("Only on A");

    expect(
      await body(await pageResponse(b.slug, `only-a-${tag}`, { sites })),
    ).toEqual({
      status: 404,
      json: { error: { code: "PAGE_NOT_FOUND", message: "Page not found" } },
    });
  });

  // docs/SEO_PLAN.md §1.
  it("serves the SEO fields, the share image resolved", async () => {
    const { json } = await body(
      await pageResponse(a.slug, `shared-${tag}`, { sites }),
    );
    expect(json.data).toMatchObject({
      seoTitle: "Search title",
      seoDesc: null,
      noindex: true,
      canonical: "https://example.dev/shared",
      seoImage: {
        id: mediaId,
        url: `https://example.invalid/share-${tag}.png`,
        alt: "Share",
      },
    });
    expect(json.data).not.toHaveProperty("seoImageId");

    const plain = await body(
      await pageResponse(a.slug, `only-a-${tag}`, { sites }),
    );
    expect(plain.json.data).toMatchObject({ seoImage: null, noindex: false });
  });

  it("serves each site's own page for a shared slug", async () => {
    const onB = await body(
      await pageResponse(b.slug, `home-${tag}`, { sites }),
    );
    expect(onB.json.data.title).toBe(`Home of ${b.slug}`);
  });

  it("lists only the site's published pages", async () => {
    const list = await body(
      await pagesListResponse(b.slug, request(), { sites }),
    );
    expect(list.json.data.map((p: { title: string }) => p.title)).toEqual([
      `Home of ${b.slug}`,
    ]);
    expect(list.json.meta).toEqual({ page: 1, pageSize: 10, total: 1 });
  });

  it("refuses bad pagination", async () => {
    expect(
      (await pagesListResponse(a.slug, request("?page=0"), { sites })).status,
    ).toBe(400);
  });
});

describe("collections", () => {
  it("lists only the site's documents", async () => {
    const onA = await body(
      await documentsListResponse(a.slug, "posts", request(), { sites }),
    );
    expect(onA.json.data.map((d: { title: string }) => d.title)).toEqual([
      "A's post",
    ]);

    const onB = await body(
      await documentsListResponse(b.slug, "posts", request(), { sites }),
    );
    expect(onB.json).toEqual({
      data: [],
      meta: { page: 1, pageSize: 10, total: 0 },
    });
  });

  // docs/BLOG_PLAN.md §1.
  it("sorts by a date field, and refuses any other sort", async () => {
    const sorted = await body(
      await documentsListResponse(
        a.slug,
        "posts",
        request("?sort=-publishedAt"),
        { sites },
      ),
    );
    expect(sorted.status).toBe(200);
    const refused = await body(
      await documentsListResponse(a.slug, "posts", request("?sort=title"), {
        sites,
      }),
    );
    expect(refused.status).toBe(400);
    expect(refused.json.error.code).toBe("INVALID_SORT");
  });

  it("serves a document under its own site only", async () => {
    expect(
      (await documentResponse(a.slug, "posts", `post-${tag}`, request(), {
        sites,
      }))!.status,
    ).toBe(200);
    expect(
      await body(
        await documentResponse(b.slug, "posts", `post-${tag}`, request(), {
          sites,
        }),
      ),
    ).toEqual({
      status: 404,
      json: { error: { code: "NOT_FOUND", message: "Post not found" } },
    });
  });

  it("treats a collection the site lacks like an unknown one", async () => {
    const lacking = await body(
      await documentsListResponse(a.slug, "categories", request(), { sites }),
    );
    const unknown = await body(
      await documentsListResponse(a.slug, "nope", request(), { sites }),
    );
    expect(lacking).toEqual({
      status: 404,
      json: {
        error: {
          code: "COLLECTION_NOT_FOUND",
          message: 'Unknown collection: "categories"',
        },
      },
    });
    expect(unknown.json.error.code).toBe("COLLECTION_NOT_FOUND");
    expect(
      (await documentResponse(a.slug, "categories", "x", request(), { sites }))
        .status,
    ).toBe(404);
  });
});

describe("sites", () => {
  it("answers an unknown site with SITE_NOT_FOUND, on every route", async () => {
    const notFound = {
      status: 404,
      json: {
        error: { code: "SITE_NOT_FOUND", message: 'Unknown site: "nope"' },
      },
    };
    expect(await body(await pageResponse("nope", "home", { sites }))).toEqual(
      notFound,
    );
    expect(
      await body(await pagesListResponse("nope", request(), { sites })),
    ).toEqual(notFound);
    expect(
      await body(
        await documentsListResponse("nope", "posts", request(), { sites }),
      ),
    ).toEqual(notFound);
    expect(
      await body(
        await documentResponse("nope", "posts", "x", request(), { sites }),
      ),
    ).toEqual(notFound);
  });

  it("serves an empty site with no row, without creating one", async () => {
    const slug = `unwritten-${tag}`;
    expect(
      (await body(await pagesListResponse(slug, request(), { sites }))).json
        .meta.total,
    ).toBe(0);
    expect((await pageResponse(slug, "home", { sites })).status).toBe(404);
    expect(await prisma.site.count({ where: { slug } })).toBe(0);
  });
});

// docs/BLOCK_LIBRARIES_PLAN.md §2: a site's own details, for its
// frontend's nav and footer.
describe("site", () => {
  it("answers with the site's name, domain and settings", async () => {
    expect(await body(await siteResponse(a.slug, { sites }))).toEqual({
      status: 200,
      json: {
        data: {
          slug: a.slug,
          name: "A",
          domain: "https://a.example.dev",
          settings: { email: "a@x.dev" },
        },
      },
    });
  });

  // docs/SEO_PLAN.md §2.
  it("answers with the default share image resolved", async () => {
    await prisma.site.update({
      where: { id: b.id },
      data: { settings: { seoDefaultImage: mediaId, seoDefaultDesc: "B" } },
    });
    expect(
      (await body(await siteResponse(b.slug, { sites }))).json.data.settings,
    ).toEqual({
      seoDefaultDesc: "B",
      seoDefaultImage: expect.objectContaining({ id: mediaId, alt: "Share" }),
    });
  });

  it("answers null settings for a site with no row", async () => {
    const slug = `unwritten-${tag}`;
    expect((await body(await siteResponse(slug, { sites }))).json.data).toEqual(
      { slug, name: "Unwritten", domain: null, settings: null },
    );
  });

  it("answers an unknown site with SITE_NOT_FOUND", async () => {
    expect((await siteResponse("nope", { sites })).status).toBe(404);
  });
});
