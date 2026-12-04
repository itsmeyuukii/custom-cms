// Reading a Document's data with its collection's type, and flattening it
// for JSON API responses — keeps a collection's public API shape looking
// like a normal resource (id/slug/status/timestamps + its fields) rather
// than exposing the Document/data wrapper underneath.

import type { Document } from "@prisma/client";
import type { CollectionConfig, CollectionData } from "./types";

/**
 * A Document's data, typed from its collection's config. This is the one
 * read-side cast (docs/TYPED_CONFIG_PLAN.md "Decisions"): every write is
 * validated against the same config, so reads don't re-parse.
 */
export function documentData<C extends CollectionConfig>(
  _config: C,
  document: Document,
): CollectionData<C> {
  return document.data as CollectionData<C>;
}

export function documentToJson(config: CollectionConfig, document: Document) {
  const data = documentData(config, document);
  // `data` first, so a field that happens to share a name with one of the
  // Document's own columns (e.g. `id`) can't replace it.
  return {
    ...data,
    id: document.id,
    slug: document.slug,
    status: document.status,
    authorId: document.authorId,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}
