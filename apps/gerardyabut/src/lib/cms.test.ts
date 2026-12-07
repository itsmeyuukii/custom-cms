// The frontend's CMS client (docs/BLOCK_LIBRARIES_PLAN.md §6): reads this
// site's settings and pages from the public API, server to server.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPage,
  getPost,
  getRedirect,
  getSite,
  listAllPosts,
  listPages,
  listPosts,
} from "./cms";

const fetchMock = vi.fn<typeof fetch>();

function respond(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("CMS_API_URL", "https://cms.test");
  vi.stubEnv("CMS_SITE", "gerardyabut");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getSite", () => {
  it("returns the site with its settings", async () => {
    const site = {
      slug: "gerardyabut",
      name: "Gerard Yabut",
      domain: null,
      settings: { name: "Gerard Yabut", role: "Engineer" },
    };
    respond(200, { data: site });

    await expect(getSite()).resolves.toEqual(site);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut",
    );
  });

  it("fails loudly when the CMS errors", async () => {
    respond(500, { error: { code: "INTERNAL", message: "boom" } });
    await expect(getSite()).rejects.toThrow("CMS request failed: 500");
  });
});

describe("getPage", () => {
  it("returns a published page with its blocks", async () => {
    const page = { id: "p1", slug: "home", title: "Home", blocks: [] };
    respond(200, { data: page });

    await expect(getPage("home")).resolves.toEqual(page);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/pages/home",
    );
  });

  it("returns null for a page that doesn't exist", async () => {
    respond(404, { error: { code: "NOT_FOUND", message: "Not found" } });
    await expect(getPage("missing")).resolves.toBeNull();
  });

  it("encodes the slug", async () => {
    respond(404, { error: { code: "NOT_FOUND", message: "Not found" } });
    await getPage("a/b");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/pages/a%2Fb",
    );
  });

  it("needs CMS_SITE", async () => {
    vi.stubEnv("CMS_SITE", "");
    await expect(getPage("home")).rejects.toThrow("CMS_SITE is not set");
  });
});

// docs/SITE_PREVIEW_PLAN.md §3: in Draft Mode, pages come from the CMS's
// draft endpoint, with the site's preview secret, never cached.
describe("getPage in Draft Mode", () => {
  it("reads the draft endpoint with the secret, uncached", async () => {
    vi.stubEnv("CMS_PREVIEW_SECRET", "s3cret");
    const page = { id: "p1", slug: "home", title: "Draft", blocks: [] };
    respond(200, { data: page });

    await expect(getPage("home", { draft: true })).resolves.toEqual(page);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/preview/pages/home",
    );
    expect(init).toMatchObject({
      cache: "no-store",
      headers: { authorization: "Bearer s3cret" },
    });
  });

  it("falls back to the published page without a secret", async () => {
    vi.stubEnv("CMS_PREVIEW_SECRET", "");
    respond(404, { error: { code: "NOT_FOUND", message: "Not found" } });
    await getPage("home", { draft: true });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/pages/home",
    );
  });
});

// docs/SEO_PLAN.md §3: the sitemap needs every published page.
describe("listPages", () => {
  it("pages through the list, 100 at a time", async () => {
    const row = (slug: string) => ({
      slug,
      updatedAt: "2026-12-01T00:00:00.000Z",
      noindex: false,
      canonical: null,
    });
    const first = Array.from({ length: 100 }, (_, i) => row(`p${i}`));
    respond(200, {
      data: first,
      meta: { page: 1, pageSize: 100, total: 101 },
    });
    respond(200, {
      data: [row("last")],
      meta: { page: 2, pageSize: 100, total: 101 },
    });

    const pages = await listPages();
    expect(pages).toHaveLength(101);
    expect(pages[100]).toEqual(row("last"));
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "https://cms.test/api/v1/sites/gerardyabut/pages?page=1&pageSize=100",
      "https://cms.test/api/v1/sites/gerardyabut/pages?page=2&pageSize=100",
    ]);
  });
});

// docs/SEO_PLAN.md §5: an old address leads to where the page lives now.
describe("getRedirect", () => {
  it("is the redirect's path, or null without one", async () => {
    respond(200, { data: { to: "/about" } });
    await expect(getRedirect("/old about")).resolves.toBe("/about");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/redirects?path=%2Fold%20about",
    );

    respond(404, { error: { code: "REDIRECT_NOT_FOUND", message: "x" } });
    await expect(getRedirect("/nothing")).resolves.toBeNull();
  });

  it("never follows a target that isn't a path on this site", async () => {
    respond(200, { data: { to: "//evil.example" } });
    await expect(getRedirect("/old")).resolves.toBeNull();
  });
});

// docs/BLOG_PLAN.md §2: the blog reads posts newest-published first.
describe("listPosts", () => {
  const meta = { page: 2, pageSize: 10, total: 11 };

  it("asks for one page, newest first, with category and cover", async () => {
    respond(200, { data: [{ slug: "a" }], meta });
    await expect(listPosts({ page: 2 })).resolves.toEqual({
      posts: [{ slug: "a" }],
      page: 2,
      pageCount: 2,
      category: null,
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/posts?page=2&pageSize=10&sort=-publishedAt&populate=category%2Ccover",
    );
  });

  it("filters by a category's slug, looked up to its id", async () => {
    respond(200, { data: { id: "c1", slug: "notes", name: "Notes" } });
    respond(200, { data: [], meta: { page: 1, pageSize: 10, total: 0 } });
    const result = await listPosts({ page: 1, category: "notes" });
    expect(result).toMatchObject({
      posts: [],
      pageCount: 1,
      category: { id: "c1", name: "Notes" },
    });
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "https://cms.test/api/v1/sites/gerardyabut/categories/notes",
      "https://cms.test/api/v1/sites/gerardyabut/posts?page=1&pageSize=10&sort=-publishedAt&populate=category%2Ccover&where%5Bcategory%5D=c1",
    ]);
  });

  it("is null for a category that doesn't exist", async () => {
    respond(404, { error: { code: "NOT_FOUND", message: "x" } });
    await expect(listPosts({ page: 1, category: "nope" })).resolves.toBeNull();
  });
});

describe("getPost", () => {
  it("is the published post with its category and images, or null", async () => {
    respond(200, { data: { slug: "hello", title: "Hello" } });
    await expect(getPost("hello")).resolves.toEqual({
      slug: "hello",
      title: "Hello",
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/posts/hello?populate=category%2Ccover%2CseoImage",
    );
    respond(404, { error: { code: "NOT_FOUND", message: "x" } });
    await expect(getPost("gone")).resolves.toBeNull();
  });
});

// docs/BLOG_PLAN.md §3: the sitemap lists every post, the feed the newest.
describe("listAllPosts", () => {
  it("pages through the posts, 100 at a time", async () => {
    respond(200, {
      data: Array.from({ length: 100 }, (_, i) => ({ slug: `p${i}` })),
      meta: { page: 1, pageSize: 100, total: 101 },
    });
    respond(200, {
      data: [{ slug: "last" }],
      meta: { page: 2, pageSize: 100, total: 101 },
    });
    const posts = await listAllPosts();
    expect(posts).toHaveLength(101);
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "https://cms.test/api/v1/sites/gerardyabut/posts?page=1&pageSize=100&sort=-publishedAt",
      "https://cms.test/api/v1/sites/gerardyabut/posts?page=2&pageSize=100&sort=-publishedAt",
    ]);
  });
});

describe("listPosts with a page size", () => {
  it("asks for that many", async () => {
    respond(200, { data: [], meta: { page: 1, pageSize: 20, total: 0 } });
    await listPosts({ page: 1, pageSize: 20 });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/posts?page=1&pageSize=20&sort=-publishedAt&populate=category%2Ccover",
    );
  });
});

// docs/BLOG_PLAN.md §4: in Draft Mode, a post's newest draft from the
// draft endpoint, with the site's preview secret, never cached.
describe("getPost in Draft Mode", () => {
  it("reads the draft endpoint with the secret, uncached", async () => {
    vi.stubEnv("CMS_PREVIEW_SECRET", "s3cret");
    respond(200, { data: { slug: "hello", title: "Draft" } });
    await getPost("hello", { draft: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/preview/posts/hello?populate=category%2Ccover%2CseoImage",
    );
    expect(init).toMatchObject({
      cache: "no-store",
      headers: { authorization: "Bearer s3cret" },
    });
  });

  it("falls back to the published post without a secret", async () => {
    vi.stubEnv("CMS_PREVIEW_SECRET", "");
    respond(404, { error: { code: "NOT_FOUND", message: "x" } });
    await getPost("hello", { draft: true });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://cms.test/api/v1/sites/gerardyabut/posts/hello?populate=category%2Ccover%2CseoImage",
    );
  });
});
