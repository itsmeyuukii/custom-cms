// Collection config shape (docs/COLLECTIONS_PLAN.md §2). The field types
// live in src/fields/ (shared with blocks, docs/TYPED_CONFIG_PLAN.md) and
// are re-exported here so existing imports keep working.

import type { DataOf } from "@/fields/infer";
import type { Field } from "@/fields/types";

export type * from "@/fields/types";

export interface CollectionConfig {
  slug: string; // e.g. "posts" — matches Document.collection
  label: string;
  labelPlural?: string;
  fields: readonly Field[];
  slugField?: string; // which field (if any) maps to Document.slug
  /**
   * The text field that names a document in pickers and messages
   * (docs/RELATIONSHIPS_PLAN.md §1). Falls back to slugField, then the id.
   */
  titleField?: string;
  access?: {
    // Permission keys, same taxonomy as everything else (docs/RBAC_PLAN.md
    // §2) — checked via requirePermission/hasPermission, no separate access
    // system. "public" for read means no auth check, matching how the
    // existing Pages/Posts REST API treats published content.
    read?: "public" | readonly string[];
    create?: readonly string[];
    update?: readonly string[];
    /**
     * Publishing changes (docs/ADMIN_UI_PLAN.md §5). Defaults to the
     * `update` list; saving a draft needs `update`.
     */
    publish?: readonly string[];
    delete?: readonly string[];
  };
}

/**
 * Declares a collection. An identity function: the `const` type
 * parameter keeps the literal config, so CollectionData can read its
 * field names and rules (docs/TYPED_CONFIG_PLAN.md §2).
 */
export function defineCollection<const C extends CollectionConfig>(
  config: C,
): C {
  return config;
}

/** The shape of a collection's Document.data, inferred from its fields. */
export type CollectionData<C extends CollectionConfig> = DataOf<C["fields"]>;
