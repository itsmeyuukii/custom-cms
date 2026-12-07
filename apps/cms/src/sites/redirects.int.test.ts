// docs/SEO_PLAN.md §5: publishing a live page under a new slug leaves a
// redirect from its old address, without chains or loops; a live page
// always beats a redirect; and the public endpoint answers with paths.

import { randomUUID } from "node:crypto";
import type { Site } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { defineSite } from "./define";
import { publishPage } from "./page-save";
import {
  addRedirect,
  deleteRedirect,
  listRedirects,
  recordDocumentPublish,
  redirectResponse,
} from "./redirects";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const tag = randomUUID().slice(0, 8);
let site: Site;
let sites: Record<string, ReturnType<typeof defineSite>> = {};
let authorId = "";
const options = () => ({ allowedBlocks: [], authorId });

beforeAll(async () => {
  site = await createSite();
  sites = {
    [site.slug]: defineSite({ slug: site.slug, name: "R", collections: [] }),
  };
  authorId = (
    await prisma.user.create({
      data: { email: `redirects-${tag}@test.invalid` },
    })
  ).id;
});

afterAll(async () => {
  await deleteSites([site.id]);
  await prisma.user.delete({ where: { id: authorId } });
});

function page(slug: string, status: "DRAFT" | "PUBLISHED" = "PUBLISHED") {
  return prisma.page.create({
    data: { siteId: site.id, slug, title: slug, status, authorId },
  });
}

function input(slug: string) {
  return {
    title: slug,
    slug,
    seoTitle: null,
    seoDesc: null,
    seoImage: null,
    noindex: false,
    canonical: null,
    blocks: [],
  };
}

async function pairs() {
  return (await listRedirects(site.id)).map((r) => `${r.from} -> ${r.to}`);
}

describe("redirects on publish", () => {
  it("follows a live page's slug, collapsing chains, the page winning", async () => {
    const a = `a-${tag}`;
    const b = `b-${tag}`;
    const c = `c-${tag}`;
    const live = await page(a);

    await publishPage(live.id, input(b), options());
    expect(await pairs()).toEqual([`/${a} -> /${b}`]);

    await publishPage(live.id, input(c), options());
    expect((await pairs()).sort()).toEqual(
      [`/${a} -> /${c}`, `/${b} -> /${c}`].sort(),
    );

    // Back to its first slug: the page lives at /a again, so nothing
    // redirects from there, and nothing redirects to itself.
    await publishPage(live.id, input(a), options());
    expect((await pairs()).sort()).toEqual(
      [`/${b} -> /${a}`, `/${c} -> /${a}`].sort(),
    );
  });

  it("leaves none for a page that was never live, or the home page", async () => {
    const draft = await page(`d-${tag}`, "DRAFT");
    await publishPage(draft.id, input(`d2-${tag}`), options());
    const home = await page("home");
    await publishPage(home.id, input(`h-${tag}`), options());
    expect(
      (await pairs()).filter(
        (p) => p.includes(`d-${tag}`) || p.includes(" /h"),
      ),
    ).toEqual([]);
  });
});

describe("redirects by hand", () => {
  it("adds, refuses bad ones, and deletes", async () => {
    await addRedirect(site.slug, "/old-x", `/new-${tag}`, { sites });
    expect(await pairs()).toContain(`/old-x -> /new-${tag}`);

    await expect(
      addRedirect(site.slug, "/same", "/same", { sites }),
    ).rejects.toThrow(UserError);
    await expect(
      addRedirect(site.slug, "https://evil.example", "/x", { sites }),
    ).rejects.toThrow(UserError);
    // A live page's address can't be redirected away.
    await page(`taken-${tag}`);
    await expect(
      addRedirect(site.slug, `/taken-${tag}`, "/x", { sites }),
    ).rejects.toThrow(`A published page lives at /taken-${tag}`);

    const [row] = (await listRedirects(site.id)).filter(
      (r) => r.from === "/old-x",
    );
    await deleteRedirect(site.slug, row.id, { sites });
    expect(await pairs()).not.toContain(`/old-x -> /new-${tag}`);
  });
});

describe("redirectResponse", () => {
  it("answers a redirect's target, 404 without one, 400 for a bad path", async () => {
    await addRedirect(site.slug, "/from-api", "/to-api", { sites });
    const get = async (path: string) => {
      const response = await redirectResponse(
        site.slug,
        new Request(`http://cms.test/x?path=${encodeURIComponent(path)}`),
        { sites },
      );
      return { status: response.status, json: await response.json() };
    };

    expect(await get("/from-api")).toEqual({
      status: 200,
      json: { data: { to: "/to-api" } },
    });
    expect((await get("/nothing-here")).status).toBe(404);
    expect((await get("//evil.example")).status).toBe(400);
    expect(
      (
        await redirectResponse(
          "nope",
          new Request("http://cms.test/x?path=/a"),
          { sites },
        )
      ).status,
    ).toBe(404);
  });
});

// docs/BLOG_PLAN.md §5: a live post published under a new slug redirects
// its old address, with paths from the site's preview map. Documents
// whose address doesn't follow their slug (projects, at /) get none.
describe("redirects on a document's publish", () => {
  let docSite: Site;
  let docSites: Record<string, ReturnType<typeof defineSite>> = {};

  beforeAll(async () => {
    docSite = await createSite();
    docSites = {
      [docSite.slug]: defineSite({
        slug: docSite.slug,
        name: "D",
        collections: ["posts", "projects", "categories"],
        preview: {
          posts: (data) => `/blog/${String(data.slug)}`,
          projects: () => "/",
        },
      }),
    };
  });

  afterAll(async () => {
    await deleteSites([docSite.id]);
  });

  const publish = (
    collection: string,
    before: { slug: string; status: "DRAFT" | "PUBLISHED" },
    slug: string,
  ) =>
    prisma.$transaction((tx) =>
      recordDocumentPublish(
        tx,
        docSite.id,
        collection,
        { data: { slug: before.slug }, status: before.status },
        { slug },
        { sites: docSites },
      ),
    );

  async function docPairs() {
    return (await listRedirects(docSite.id))
      .map((r) => `${r.from} -> ${r.to}`)
      .sort();
  }

  it("follows a live post's slug through the site's map, collapsing chains", async () => {
    await publish("posts", { slug: "a", status: "PUBLISHED" }, "b");
    expect(await docPairs()).toEqual(["/blog/a -> /blog/b"]);
    await publish("posts", { slug: "b", status: "PUBLISHED" }, "c");
    expect(await docPairs()).toEqual([
      "/blog/a -> /blog/c",
      "/blog/b -> /blog/c",
    ]);
    // A post published at an address that redirects: the post wins.
    await publish("posts", { slug: "new", status: "DRAFT" }, "a");
    expect(await docPairs()).toEqual(["/blog/b -> /blog/c"]);
  });

  it("leaves none for a never-live post, a project, or an unmapped collection", async () => {
    await publish("posts", { slug: "x", status: "DRAFT" }, "y");
    await publish("projects", { slug: "p", status: "PUBLISHED" }, "q");
    await publish("categories", { slug: "c1", status: "PUBLISHED" }, "c2");
    expect(await docPairs()).toEqual(["/blog/b -> /blog/c"]);
  });
});
