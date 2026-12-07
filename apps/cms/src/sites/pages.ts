// Published pages, always within one site (docs/MULTI_SITE_PLAN.md §3).
// Used by the public API and the CMS's own page render.

import { prisma } from "@/lib/prisma";

export function findPublishedPage(siteId: string, slug: string) {
  return prisma.page.findUnique({
    where: { siteId_slug: { siteId, slug }, status: "PUBLISHED" },
    include: {
      blocks: {
        // Hidden blocks stay in the admin only (docs/ADMIN_UI_PLAN.md §6).
        where: { hidden: false },
        orderBy: { order: "asc" },
        include: { component: true },
      },
    },
  });
}

export async function listPublishedPages(
  siteId: string,
  { page, pageSize }: { page: number; pageSize: number },
) {
  const where = { siteId, status: "PUBLISHED" as const };
  const [pages, total] = await Promise.all([
    prisma.page.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.page.count({ where }),
  ]);
  return { pages, total };
}
