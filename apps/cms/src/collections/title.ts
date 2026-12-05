import type { CollectionConfig } from "./types";

/**
 * How a document is named in pickers and messages
 * (docs/RELATIONSHIPS_PLAN.md §1): its titleField, else its slug, else
 * its id.
 */
export function documentTitle(
  config: CollectionConfig,
  document: { id: string; slug: string | null; data: unknown },
): string {
  if (config.titleField) {
    const data = document.data as Record<string, unknown> | null;
    const value = data?.[config.titleField];
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return document.slug ?? document.id;
}
