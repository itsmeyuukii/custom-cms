// docs/BLOG_PLAN.md §1: `sort` orders a collection list by a date field
// (as stored, ISO dates sort as text) or a timestamp. Documents without
// the date come last either way; ties go to the newest created.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { createSite, deleteSites } from "@/test/site-fixtures";
import { listDocuments } from "./find";
import { defineCollection } from "./types";

// access.ts imports the NextAuth config; listing needs no session.
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

const tag = randomUUID().slice(0, 8);
const events = defineCollection({
  slug: `test-events-${tag}`,
  label: "Event",
  fields: [
    { name: "name", type: "text" },
    { name: "on", type: "date" },
  ],
});

let site = "";
let clock = Date.UTC(2020, 0, 1);

beforeAll(async () => {
  site = (await createSite()).id;
  const rows: [string, string | undefined][] = [
    ["mid", "2026-06-01"],
    ["undated", undefined],
    ["old", "2025-01-01"],
    ["newA", "2026-12-01"],
    ["newB", "2026-12-01"],
  ];
  for (const [name, on] of rows) {
    await prisma.document.create({
      data: {
        siteId: site,
        collection: events.slug,
        status: "PUBLISHED",
        data: on ? { name, on } : { name },
        createdAt: new Date((clock += 1000)),
      },
    });
  }
});

afterAll(async () => {
  await deleteSites([site]);
});

async function names(sort: { field: string; desc: boolean } | null) {
  const { documents } = await listDocuments(events, {
    siteId: site,
    page: 1,
    pageSize: 10,
    where: {},
    sort,
  });
  return documents.map((d) => (d.data as { name: string }).name);
}

describe("listDocuments sort", () => {
  it("orders by a date field, newest first, undated last, ties by creation", async () => {
    expect(await names({ field: "on", desc: true })).toEqual([
      "newB",
      "newA",
      "mid",
      "old",
      "undated",
    ]);
  });

  it("orders oldest first too, still undated last", async () => {
    expect(await names({ field: "on", desc: false })).toEqual([
      "old",
      "mid",
      "newB",
      "newA",
      "undated",
    ]);
  });

  it("orders by a timestamp column", async () => {
    expect(await names({ field: "createdAt", desc: false })).toEqual([
      "mid",
      "undated",
      "old",
      "newA",
      "newB",
    ]);
  });
});
