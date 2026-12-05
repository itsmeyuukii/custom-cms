// The choices a relationship picker offers (docs/RELATIONSHIPS_PLAN.md
// §4): the target collection's documents, any status (drafts can be
// picked), named by documentTitle and ordered by that name.

import { Prisma } from "@prisma/client";
import type { Field, RelationshipOption } from "@/fields/types";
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
 * field name. Relationships inside array or blocks fields are edited as
 * JSON and get none. Each target collection is queried once, up to
 * `limit` documents, plus whichever targets `data` already holds, so a
 * stored target past the limit still shows by name.
 */
export async function relationshipOptions(
  fields: readonly Field[],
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
      const rows = await prisma.$queryRaw<Row[]>(Prisma.sql`
        SELECT id, slug, status, data FROM (
          (SELECT id, slug, status, data FROM "Document"
            WHERE collection = ${to}
            ORDER BY COALESCE(NULLIF(data->>${titleField}::text, ''), slug, id), id
            LIMIT ${limit})
          UNION
          SELECT id, slug, status, data FROM "Document"
            WHERE collection = ${to} AND id = ANY(${[...ids]}::text[])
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
