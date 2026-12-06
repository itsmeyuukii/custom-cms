// A page's blocks with their references resolved
// (docs/BLOCK_LIBRARIES_PLAN.md §5), so a frontend renders a page from
// one request. A relationship becomes the related document (published,
// on the page's site, in a collection the caller can read), with that
// document's own images resolved; an upload becomes the image. Depth is
// fixed: block → document → image. Relationships inside a resolved
// document stay ids.

import { hasReadAccess } from "@/collections/access";
import { loadImages } from "@/collections/find";
import { collectionRegistry } from "@/collections/registry";
import { documentToJson } from "@/collections/serialize";
import type { CollectionConfig } from "@/collections/types";
import { blockConfigs } from "@/components/blocks/configs";
import type { BlockConfig } from "@/components/blocks/define";
import { collectReferences, type Reference } from "@/fields/references";
import { replaceReferences, type Resolved } from "@/fields/replace";
import { prisma } from "@/lib/prisma";

type Blocks = Readonly<Record<string, BlockConfig>>;
type Json = Record<string, unknown>;

type StoredBlock = { data: unknown; component: { key: string } };

/**
 * The page's blocks with references resolved, in a few queries for the
 * whole page: one per referenced collection, one for the images.
 */
export async function resolvePageBlocks<B extends StoredBlock>(
  blocks: B[],
  {
    siteId,
    roleSlugs,
    registry = blockConfigs,
    collections = collectionRegistry,
  }: {
    siteId: string;
    roleSlugs: string[] | undefined;
    registry?: Blocks;
    collections?: Record<string, CollectionConfig>;
  },
): Promise<B[]> {
  const configOf = (block: StoredBlock) =>
    Object.hasOwn(registry, block.component.key)
      ? registry[block.component.key]
      : undefined;

  const references: Reference[] = blocks.flatMap((block) => {
    const config = configOf(block);
    return config ? collectReferences(config.fields, block.data, registry) : [];
  });
  if (references.length === 0) return blocks;

  // Related documents, by collection.
  const wanted = new Map<string, Set<string>>();
  for (const { target, id } of references) {
    if (target.kind !== "document") continue;
    const ids = wanted.get(target.collection) ?? new Set<string>();
    wanted.set(target.collection, ids.add(id));
  }
  const documents = new Map<string, Json>(); // "collection:id" → JSON
  const imageIds = references.flatMap((r) =>
    r.target.kind === "media" ? [r.id] : [],
  );
  const loaded: { config: CollectionConfig; json: Json }[] = [];
  await Promise.all(
    [...wanted].map(async ([slug, ids]) => {
      const config = Object.hasOwn(collections, slug)
        ? collections[slug]
        : undefined;
      if (!config || !(await hasReadAccess(roleSlugs, config))) return;
      const rows = await prisma.document.findMany({
        where: {
          siteId,
          collection: slug,
          status: "PUBLISHED",
          id: { in: [...ids] },
        },
      });
      for (const row of rows) {
        const json: Json = documentToJson(config, row);
        loaded.push({ config, json });
        documents.set(`${slug}:${row.id}`, json);
        for (const ref of collectReferences(config.fields, json, registry)) {
          if (ref.target.kind === "media") imageIds.push(ref.id);
        }
      }
    }),
  );

  const images = await loadImages(imageIds);
  const media = (id: string) => images.get(id);
  // The documents' own images; their relationships stay ids.
  for (const { config, json } of loaded) {
    const withImages = replaceReferences(
      config.fields,
      json,
      { document: () => undefined, media },
      { relationships: false, blocks: registry },
    ) as Json;
    Object.assign(json, withImages);
  }

  const resolved: Resolved = {
    document: (collection, id) => documents.get(`${collection}:${id}`),
    media,
  };
  return blocks.map((block) => {
    const config = configOf(block);
    return config
      ? {
          ...block,
          data: replaceReferences(config.fields, block.data, resolved, {
            blocks: registry,
          }),
        }
      : block;
  });
}
