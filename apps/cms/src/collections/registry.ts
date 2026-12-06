// Collection registry (docs/COLLECTIONS_PLAN.md §2) — mirrors the pattern
// src/components/blocks/registry.tsx already uses for Components: a config
// object registers itself here by its slug, and the generic actions/admin
// UI/API all look collections up through this map rather than importing a
// specific collection by name.

import type { CollectionConfig } from "./types";
import { categories } from "./categories";
import { posts } from "./posts";
import { projects } from "./projects";

export const collectionRegistry: Record<string, CollectionConfig> = {
  posts,
  categories,
  projects,
};

export function getCollectionConfig(slug: string): CollectionConfig {
  const config = collectionRegistry[slug];
  if (!config) throw new Error(`Unknown collection: "${slug}"`);
  return config;
}
