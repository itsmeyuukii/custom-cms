// Throwaway Site rows for integration tests (docs/MULTI_SITE_PLAN.md §2).
// Every Page and Document needs a site; each test file makes its own,
// uniquely slugged, so tests never see seed data's or each other's.

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** A slug no other test uses, for a site that has no row yet. */
export function uniqueSiteSlug() {
  return `test-${randomUUID()}`;
}

export function createSite() {
  return prisma.site.create({ data: { slug: uniqueSiteSlug() } });
}

/**
 * Deletes the sites and everything on them. Site has no cascade
 * (removing a site from code mustn't delete its content), so its pages
 * (and their blocks) and documents go first.
 */
export async function deleteSites(ids: string[]) {
  const siteId = { in: ids };
  await prisma.document.deleteMany({ where: { siteId } });
  await prisma.page.deleteMany({ where: { siteId } });
  await prisma.site.deleteMany({ where: { id: siteId } });
}
