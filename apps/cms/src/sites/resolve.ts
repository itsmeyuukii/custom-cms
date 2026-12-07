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
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Blocks = Readonly<Record<string, BlockConfig>>;
type Json = Record<string, unknown>;

/** Each document's newest version's snapshot, when that version is a draft. */
async function newestDrafts(documentIds: string[]) {
  const drafts = new Map<string, Prisma.JsonValue>();
  if (documentIds.length === 0) return drafts;
  const versions = await prisma.version.findMany({
    where: { documentId: { in: documentIds } },
    distinct: ["documentId"],
    orderBy: [{ documentId: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    select: { documentId: true, kind: true, snapshot: true },
  });
  for (const version of versions) {
    if (version.kind === "DRAFT" && version.documentId) {
      drafts.set(version.documentId, version.snapshot);
    }
  }
  return drafts;
}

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
    preview = false,
  }: {
    siteId: string;
    roleSlugs: string[] | undefined;
    /**
     * Draft preview (docs/SITE_PREVIEW_PLAN.md §2): related documents in
     * any status but archived, each as its newest draft if it has one.
     */
    preview?: boolean;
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
          status: preview ? { not: "ARCHIVED" } : "PUBLISHED",
          id: { in: [...ids] },
        },
      });
      const drafts = preview
        ? await newestDrafts(rows.map((row) => row.id))
        : new Map<string, Prisma.JsonValue>();
      for (const stored of rows) {
        const row = drafts.has(stored.id)
          ? { ...stored, data: drafts.get(stored.id)! }
          : stored;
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
