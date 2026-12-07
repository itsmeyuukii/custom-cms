// docs/ADMIN_UI_PLAN.md §5: a document's draft is a version only; publish
// writes the data, the status and a version, with full validation.

import { randomUUID } from "node:crypto";
import type { Site } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { currentDraft, listVersions } from "@/lib/versions";
import { cleanupRbac, createRole } from "@/test/rbac-fixtures";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { publishDocument, saveDocumentDraft } from "./actions";

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth }));

const tag = randomUUID().slice(0, 8);
let site: Site;
let userId = "";
let editor = "";
let nobody = "";

beforeAll(async () => {
  site = await createSite();
  userId = (
    await prisma.user.create({ data: { email: `drafts-${tag}@test.invalid` } })
  ).id;
  // posts' update (and so publish) access is posts:edit.
  await prisma.permission.upsert({
    where: { key: "posts:edit" },
    update: {},
    create: { key: "posts:edit", label: "Edit posts", group: "Posts" },
  });
  editor = await createRole(["posts:edit"]);
  nobody = await createRole();
});

afterAll(async () => {
  await deleteSites([site.id]);
  await prisma.user.delete({ where: { id: userId } });
  await cleanupRbac([editor, nobody], []);
});

function signInAs(role: string) {
  auth.mockResolvedValue({
    user: { id: userId, roleSlugs: [role] },
    expires: "2099-01-01T00:00:00.000Z",
  });
}

async function post(title: string) {
  const slug = `post-${tag}-${randomUUID().slice(0, 6)}`;
  return prisma.document.create({
    data: {
      siteId: site.id,
      collection: "posts",
      slug,
      data: { title, slug, body: "Live" },
    },
  });
}

describe("document drafts", () => {
  it("saves an unfinished draft without touching the document", async () => {
    signInAs(editor);
    const doc = await post("Live title");
    await saveDocumentDraft(doc.id, { title: "Draft title" });

    expect(
      (await prisma.document.findUniqueOrThrow({ where: { id: doc.id } })).data,
    ).toMatchObject({ title: "Live title" });
    expect((await currentDraft({ documentId: doc.id }))?.snapshot).toEqual({
      title: "Draft title",
    });
  });

  it("publishes: data, status and a version", async () => {
    signInAs(editor);
    const doc = await post("Old");
    const data = { title: "New", slug: `new-${tag}`, body: "Body" };
    await saveDocumentDraft(doc.id, data);
    await publishDocument(doc.id, data);

    const saved = await prisma.document.findUniqueOrThrow({
      where: { id: doc.id },
    });
    expect(saved).toMatchObject({
      status: "PUBLISHED",
      slug: `new-${tag}`,
      data,
    });
    expect(await currentDraft({ documentId: doc.id })).toBeNull();
    expect(
      (await listVersions({ documentId: doc.id })).map((v) => v.kind),
    ).toEqual(["PUBLISHED", "DRAFT"]);
  });

  it("refuses to publish an unfinished document", async () => {
    signInAs(editor);
    const doc = await post("Old");
    await expect(publishDocument(doc.id, { title: "No body" })).rejects.toThrow(
      /body/,
    );
    expect(
      (await prisma.document.findUniqueOrThrow({ where: { id: doc.id } }))
        .status,
    ).toBe("DRAFT");
  });

  it("refuses both without access", async () => {
    signInAs(nobody);
    const doc = await post("Old");
    await expect(saveDocumentDraft(doc.id, { title: "x" })).rejects.toThrow(
      "Forbidden",
    );
    await expect(
      publishDocument(doc.id, { title: "x", slug: "x", body: "x" }),
    ).rejects.toThrow("Forbidden");
    expect(await listVersions({ documentId: doc.id })).toEqual([]);
  });
});
