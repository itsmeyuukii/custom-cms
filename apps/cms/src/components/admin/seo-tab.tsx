// The SEO tab's search preview (docs/SEO_PLAN.md §4), for any edit view
// whose fields include the SEO fields: pages, and collections that spread
// them (posts). Passed to FieldLayout as `tabHeaders`.

import type { ReactNode } from "react";
import { SearchPreview } from "@/fields/editor/SearchPreview";
import type { Field } from "@/fields/types";
import type { SiteConfig } from "@/sites/define";
import { searchPreviewSite } from "@/sites/search-preview-site";

export async function seoTabHeaders(
  site: SiteConfig,
  fields: readonly Field[],
  {
    titleField = "title",
    slugField = "slug",
    pathPrefix,
  }: { titleField?: string; slugField?: string; pathPrefix: string },
): Promise<Record<string, ReactNode>> {
  if (!fields.some((field) => field.name === "seoTitle")) return {};
  const names = new Set(fields.map((field) => field.name));
  return {
    SEO: (
      <SearchPreview
        titleFields={["seoTitle", titleField]}
        // A post's excerpt stands in for its description (§1).
        descFields={["seoDesc", ...(names.has("excerpt") ? ["excerpt"] : [])]}
        slugField={slugField}
        pathPrefix={pathPrefix}
        site={await searchPreviewSite(site)}
      />
    ),
  };
}
