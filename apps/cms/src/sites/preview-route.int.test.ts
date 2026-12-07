// docs/SITE_PREVIEW_PLAN.md §4: the admin's Preview route checks the
// editor may edit what they preview, then sends them to the site with a
// signed link, or to the CMS's own render when the site has no preview.

import { randomUUID } from "node:crypto";
import { verifyPreview } from "@custom-cms/preview";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { cleanupRbac, createRole } from "@/test/rbac-fixtures";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { defineSite } from "./define";
import { previewSecretEnv } from "./preview-api";
import { previewRedirect } from "./preview-route";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const secret = `secret-${randomUUID()}`;
let a = { id: "", slug: "" };
let sites: Record<string, ReturnType<typeof defineSite>> = {};
const made = { user: "", page: "", home: "", project: "", post: "" };
// The seed grants pages:edit and projects:edit; CI's database isn't
// seeded, so they're created here when missing (and only then removed).
const needed = ["pages:edit", "projects:edit"];
const createdKeys: string[] = [];
let editor: string[] = [];
let viewer: string[] = [];

beforeAll(async () => {
  for (const key of needed) {
    if (!(await prisma.permission.findUnique({ where: { key } }))) {
      await prisma.permission.create({
        data: { key, label: key, group: "test" },
      });
      createdKeys.push(key);
    }
  }
  editor = [await createRole(needed)];
  viewer = [await createRole()];
  a = await createSite();
  await prisma.site.update({
    where: { id: a.id },
    data: { domain: "https://site.test" },
  });
  sites = {
    [a.slug]: defineSite({
      slug: a.slug,
      name: "A",
      collections: ["projects", "posts"],
      preview: { projects: () => "/" },
    }),
  };
  process.env[previewSecretEnv(a.slug)] = secret;
  made.user = (
    await prisma.user.create({
      data: { email: `preview-route-${randomUUID()}@test.invalid` },
    })
  ).id;
  const page = (slug: string) =>
    prisma.page.create({
      data: { siteId: a.id, slug, title: slug, authorId: made.user },
    });
  made.page = (await page(`about-${randomUUID().slice(0, 8)}`)).id;
  made.home = (await page("home")).id;
  const doc = (collection: string) =>
    prisma.document.create({
      data: {
        siteId: a.id,
        collection,
        slug: `d-${randomUUID()}`,
        data: { title: "T", slug: "t", description: "d", body: "b" },
      },
    });
  made.project = (await doc("projects")).id;
  made.post = (await doc("posts")).id;
});

afterAll(async () => {
  delete process.env[previewSecretEnv(a.slug)];
  await deleteSites([a.id]);
  await prisma.user.delete({ where: { id: made.user } });
  await cleanupRbac([...editor, ...viewer], createdKeys);
});

async function linkPath(location: string) {
  const url = new URL(location);
  expect(url.origin + url.pathname).toBe("https://site.test/api/draft");
  return verifyPreview(secret, url.searchParams.get("token")!, {
    site: a.slug,
  });
}

describe("previewRedirect", () => {
  it("sends an editor to the site with a signed link to the page", async () => {
    const result = await previewRedirect(
      a.slug,
      new URLSearchParams({ page: made.page }),
      editor,
      { sites },
    );
    expect(result.status).toBe(307);
    const page = await prisma.page.findUniqueOrThrow({
      where: { id: made.page },
    });
    expect(await linkPath(result.location!)).toEqual({
      path: `/${page.slug}`,
    });
  });

  it("previews the home page at /", async () => {
    const result = await previewRedirect(
      a.slug,
      new URLSearchParams({ page: made.home }),
      editor,
      { sites },
    );
    expect(await linkPath(result.location!)).toEqual({ path: "/" });
  });

  it("previews a project where the site shows it", async () => {
    const result = await previewRedirect(
      a.slug,
      new URLSearchParams({ collection: "projects", id: made.project }),
      editor,
      { sites },
    );
    expect(await linkPath(result.location!)).toEqual({ path: "/" });
  });

  it("refuses a viewer", async () => {
    const cases: Record<string, string>[] = [
      { page: made.page },
      { collection: "projects", id: made.project },
    ];
    for (const params of cases) {
      const result = await previewRedirect(
        a.slug,
        new URLSearchParams(params),
        viewer,
        { sites },
      );
      expect(result.status).toBe(403);
      expect(result.location).toBeUndefined();
    }
  });

  it("is a 404 for a collection the site doesn't preview, or an unknown id", async () => {
    const cases: Record<string, string>[] = [
      { collection: "posts", id: made.post },
      { page: "nope" },
      {},
    ];
    for (const params of cases) {
      const result = await previewRedirect(
        a.slug,
        new URLSearchParams(params),
        editor,
        { sites },
      );
      expect(result.status, JSON.stringify(params)).toBe(404);
    }
  });

  it("falls back to the CMS's own render without a secret", async () => {
    delete process.env[previewSecretEnv(a.slug)];
    try {
      const page = await prisma.page.findUniqueOrThrow({
        where: { id: made.page },
      });
      const result = await previewRedirect(
        a.slug,
        new URLSearchParams({ page: made.page }),
        editor,
        { sites },
      );
      expect(result).toEqual({
        status: 307,
        location: `/sites/${a.slug}/${page.slug}?draft=1`,
      });
    } finally {
      process.env[previewSecretEnv(a.slug)] = secret;
    }
  });
});
