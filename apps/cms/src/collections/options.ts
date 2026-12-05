// The choices a relationship picker offers (docs/RELATIONSHIPS_PLAN.md
// §4): the target collection's documents, any status (drafts can be
// picked), named by documentTitle and ordered by that name.

import { Prisma } from "@prisma/client";
import type { Field, MediaOption, RelationshipOption } from "@/fields/types";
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
 * no row). Relationships inside array or blocks fields are edited as
 * JSON and get none. Each target collection is queried once, up to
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
 * the whole form; none when it has no top-level upload field. Upload
 * fields inside array or blocks fields are edited as JSON.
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
  const select = { id: true, url: true, filename: true, alt: true } as const;

  const [newest, extra] = await Promise.all([
    prisma.media.findMany({
      select,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    }),
    stored.length === 0
      ? Promise.resolve([])
      : prisma.media.findMany({ select, where: { id: { in: stored } } }),
  ]);
  const shown = new Set(newest.map((media) => media.id));
  return [...newest, ...extra.filter((media) => !shown.has(media.id))];
}
