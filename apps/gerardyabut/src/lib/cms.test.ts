// The frontend's CMS client (docs/BLOCK_LIBRARIES_PLAN.md §6): reads this
// site's settings and pages from the public API, server to server.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPage, getSite } from "./cms";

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
