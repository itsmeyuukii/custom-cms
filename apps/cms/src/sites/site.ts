// The Site row (docs/MULTI_SITE_PLAN.md §2): created the first time
// something is written to the site. Reads use findSiteId and treat a
// missing row as a site with no content, so a read never writes.

import { prisma } from "@/lib/prisma";

export function ensureSite(slug: string) {
  return prisma.site.upsert({
    where: { slug },
    update: {},
    create: { slug },
  });
}

export async function findSiteId(slug: string): Promise<string | null> {
  const site = await prisma.site.findUnique({
    where: { slug },
    select: { id: true },
  });
  return site?.id ?? null;
}

/** Sets (or, with null, clears) the site's domain; a settings write. */
export function setSiteDomain(slug: string, domain: string | null) {
  return prisma.site.upsert({
    where: { slug },
    update: { domain },
    create: { slug, domain },
  });
}
