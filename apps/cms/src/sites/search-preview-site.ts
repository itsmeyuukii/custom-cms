// The site's side of the editor's search preview (docs/SEO_PLAN.md §4):
// its domain and SEO defaults, as the frontend uses them (§2, §3).

import type { PreviewSite } from "@/fields/search-preview";
import { prisma } from "@/lib/prisma";
import type { SiteConfig } from "./define";

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;

export async function searchPreviewSite(
  site: SiteConfig,
): Promise<PreviewSite> {
  const row = await prisma.site.findUnique({
    where: { slug: site.slug },
    select: { domain: true, settings: true },
  });
  const settings =
    row?.settings && typeof row.settings === "object"
      ? (row.settings as Record<string, unknown>)
      : {};
  const name = text(settings.name) ?? site.name;
  const role = text(settings.role);
  return {
    domain: row?.domain ?? null,
    slug: site.slug,
    name,
    titleTemplate: text(settings.seoTitleTemplate),
    defaultDesc: text(settings.seoDefaultDesc),
    // The site's default title: its name, and role when it has one.
    homeTitle: role ? `${name}, ${role}` : name,
  };
}
