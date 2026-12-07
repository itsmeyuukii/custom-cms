// The choices a relationship picker offers (docs/RELATIONSHIPS_PLAN.md
// §4): the target collection's documents, any status (drafts can be
// picked), named by documentTitle and ordered by that name.

import { Prisma } from "@prisma/client";
import type { Field, MediaOption, RelationshipOption } from "@/fields/types";
import { blockConfigs } from "@/components/blocks/configs";
import type { EditorOptions } from "@/fields/editor/types";
import type { BlockFields } from "@/fields/editor/values";
import { collectReferences } from "@/fields/references";
import { prisma } from "@/lib/prisma";
import { collectionRegistry } from "./registry";
import { documentTitle } from "./title";
import type { CollectionConfig } from "./types";

type Row = {
  id: string;
  slug: string | null;
  status: RelationshipOption["status"];
  data: unknown;
};

/**
 * Options for each top-level relationship field in `fields`, keyed by
 * field name, from the documents on `siteId` only (a target must be on
 * the same site, docs/MULTI_SITE_PLAN.md §3; none while the site has
 * no row). Top-level fields only: the field editor uses editorOptions,
 * below, which covers every depth. Each target collection is queried once, up to
 * `limit` documents, plus whichever targets `data` already holds, so a
 * stored target past the limit still shows by name.
 */
export async function relationshipOptions(
  fields: readonly Field[],
  siteId: string | null,
  data: Record<string, unknown> = {},
  {
    collections = collectionRegistry,
    limit = 500,
  }: {
    collections?: Record<string, CollectionConfig>;
    limit?: number;
  } = {},
): Promise<Record<string, RelationshipOption[]>> {
  const relationships = fields.filter((field) => field.type === "relationship");

  const stored = new Map<string, Set<string>>();
  for (const field of relationships) {
    const ids = stored.get(field.to) ?? new Set<string>();
    const value = data[field.name];
    for (const id of Array.isArray(value) ? value : [value]) {
      if (typeof id === "string") ids.add(id);
    }
    stored.set(field.to, ids);
  }

  const byCollection = new Map<string, RelationshipOption[]>();
  await Promise.all(
    [...stored].map(async ([to, ids]) => {
      const config = collections[to];
      // Ordered by the name the picker shows: titleField, else slug, else id.
      const titleField = config?.titleField ?? null;
      // No Site row yet: nothing has been written to the site.
      const rows =
        siteId === null
          ? []
          : await prisma.$queryRaw<Row[]>(Prisma.sql`
        SELECT id, slug, status, data FROM (
          (SELECT id, slug, status, data FROM "Document"
            WHERE "siteId" = ${siteId} AND collection = ${to}
            ORDER BY COALESCE(NULLIF(data->>${titleField}::text, ''), slug, id), id
            LIMIT ${limit})
          UNION
          SELECT id, slug, status, data FROM "Document"
            WHERE "siteId" = ${siteId} AND collection = ${to} AND id = ANY(${[...ids]}::text[])
        ) found
        ORDER BY COALESCE(NULLIF(data->>${titleField}::text, ''), slug, id), id
      `);
      byCollection.set(
        to,
        rows.map((row) => ({
          id: row.id,
          title: config ? documentTitle(config, row) : (row.slug ?? row.id),
          status: row.status,
        })),
      );
    }),
  );

  return Object.fromEntries(
    relationships.map((field) => [field.name, byCollection.get(field.to)!]),
  );
}

/**
 * The images an upload picker offers (docs/UPLOAD_REFERENCES_PLAN.md
 * §4): the newest `limit`, plus any image a top-level upload field in
 * `data` already holds, so it still shows past the limit. One query for
 * the whole form; none when it has no top-level upload field. The field
 * editor uses editorOptions, below, for every depth.
 */
export async function mediaOptions(
  fields: readonly Field[],
  data: Record<string, unknown> = {},
  { limit = 48 }: { limit?: number } = {},
): Promise<MediaOption[]> {
  const uploads = fields.filter((field) => field.type === "upload");
  if (uploads.length === 0) return [];

  const stored = uploads
    .map((field) => data[field.name])
    .filter((id): id is string => typeof id === "string");
  return loadMedia(stored, limit);
}

/** The newest `limit` images, plus the `stored` ones not among them. */
async function loadMedia(
  stored: readonly string[],
  limit: number,
): Promise<MediaOption[]> {
  const select = { id: true, url: true, filename: true, alt: true } as const;
  const [newest, extra] = await Promise.all([
    prisma.media.findMany({
      select,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    }),
    stored.length === 0
      ? Promise.resolve([])
      : prisma.media.findMany({ select, where: { id: { in: [...stored] } } }),
  ]);
  const shown = new Set(newest.map((media) => media.id));
  return [...newest, ...extra.filter((media) => !shown.has(media.id))];
}

/** The collections relationships in `fields` point at, at any depth, and
 * whether any upload field exists. */
function referenceTargets(
  fields: readonly Field[],
  blocks: BlockFields,
  out: { collections: Set<string>; media: boolean },
  seen = new Set<string>(),
) {
  for (const field of fields) {
    if (field.type === "relationship") out.collections.add(field.to);
    else if (field.type === "upload") out.media = true;
    else if (field.type === "array") {
      referenceTargets(field.fields, blocks, out, seen);
    } else if (field.type === "blocks") {
      for (const [key, block] of Object.entries(blocks)) {
        if (field.allow && !field.allow.includes(key)) continue;
        // A block that can hold itself is walked once.
        if (seen.has(key)) continue;
        seen.add(key);
        referenceTargets(block.fields, blocks, out, seen);
      }
    }
  }
}

/**
 * Everything the field editor (src/fields/editor/) offers for a form:
 * relationship and upload choices for fields at any depth, including
 * array rows and blocks (docs/ADMIN_UI_PLAN.md §4). Each target
 * collection is queried once, like relationshipOptions, and images once,
 * like mediaOptions; ids `data` already holds anywhere are always
 * included, so a stored target past a limit still shows by name.
 */
export async function editorOptions(
  fields: readonly Field[],
  siteId: string | null,
  data: Record<string, unknown> = {},
  {
    blocks = blockConfigs,
    collections = collectionRegistry,
    limit = 500,
    mediaLimit = 48,
  }: {
    blocks?: BlockFields;
    collections?: Record<string, CollectionConfig>;
    limit?: number;
    mediaLimit?: number;
  } = {},
): Promise<EditorOptions> {
  const targets = { collections: new Set<string>(), media: false };
  referenceTargets(fields, blocks, targets);

  const storedDocs = new Map<string, string[]>();
  const storedMedia: string[] = [];
  for (const { target, id } of collectReferences(fields, data, blocks)) {
    if (target.kind === "media") storedMedia.push(id);
    else {
      storedDocs.set(target.collection, [
        ...(storedDocs.get(target.collection) ?? []),
        id,
      ]);
    }
  }

  const [relationships, media] = await Promise.all([
    Promise.all(
      [...targets.collections].map(async (to) => {
        const options = await relationshipOptions(
          [{ name: "ids", type: "relationship", to, many: true }],
          siteId,
          { ids: storedDocs.get(to) ?? [] },
          { collections, limit },
        );
        return [to, options.ids] as const;
      }),
    ),
    targets.media
      ? loadMedia(storedMedia, mediaLimit)
      : Promise.resolve<MediaOption[]>([]),
  ]);
  return { relationships: Object.fromEntries(relationships), media };
}
