// The database side of the public collection API's query parameters
// (docs/RELATIONSHIPS_PLAN.md §5). Published documents only, always:
// that filter is what lets these endpoints skip an auth check.

import { Prisma, type Document } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hasReadAccess } from "./access";
import {
  populatableField,
  relationshipField,
  wherePattern,
  type ListQuery,
} from "./query";
import { collectionRegistry } from "./registry";
import { documentToJson } from "./serialize";
import type { CollectionConfig } from "./types";

/**
 * One page of a site's published documents in a collection, newest
 * first (docs/MULTI_SITE_PLAN.md §3). A `where` filter is a single
 * `data @> pattern` (served by the `Document_data_idx` GIN index), which
 * Prisma's Json filters don't generate, so the page's ids come from raw
 * SQL and the rows from `findMany`.
 */
/**
 * The list order (docs/BLOG_PLAN.md §1): newest updated by default; a
 * sort field (checked by parseSort) with missing values last and ties
 * going to the newest created.
 */
function orderBy(sort: ListQuery["sort"]): Prisma.Sql {
  if (!sort) return Prisma.sql`"updatedAt" DESC, id DESC`;
  const direction = sort.desc ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const key =
    sort.field === "createdAt"
      ? Prisma.sql`"createdAt"`
      : sort.field === "updatedAt"
        ? Prisma.sql`"updatedAt"`
        : Prisma.sql`data->>${sort.field}`;
  return Prisma.sql`${key} ${direction} NULLS LAST, "createdAt" DESC, id DESC`;
}

export async function listDocuments(
  config: CollectionConfig,
  {
    siteId,
    page,
    pageSize,
    where,
    sort = null,
  }: { siteId: string } & Pick<ListQuery, "page" | "pageSize" | "where"> &
    Partial<Pick<ListQuery, "sort">>,
): Promise<{ documents: Document[]; total: number }> {
  const filter =
    Object.keys(where).length === 0
      ? Prisma.empty
      : Prisma.sql`AND data @> ${JSON.stringify(wherePattern(config, where))}::jsonb`;
  const matching = Prisma.sql`
    FROM "Document"
    WHERE "siteId" = ${siteId} AND collection = ${config.slug}
      AND status = 'PUBLISHED' ${filter}`;

  const [rows, [{ total }]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id ${matching}
      ORDER BY ${orderBy(sort)}
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::int AS total ${matching}`,
  ]);

  const found = await prisma.document.findMany({
    where: { id: { in: rows.map((row) => row.id) } },
  });
  const byId = new Map(found.map((document) => [document.id, document]));
  return {
    documents: rows.flatMap((row) => byId.get(row.id) ?? []),
    total,
  };
}

type Target = { siteId: string; json: ReturnType<typeof documentToJson> };

/**
 * `documents` as API JSON, with each `populate` field's ids replaced by
 * the related documents (one level deep: those keep their own ids). A
 * target that isn't published, doesn't exist, is on another site, or
 * sits in a collection the caller can't read becomes `null`, or is
 * dropped from a `many` list. One query per target collection for the
 * whole page.
 */
export async function populateDocuments(
  roleSlugs: string[] | undefined,
  config: CollectionConfig,
  documents: Document[],
  populate: string[],
  {
    collections = collectionRegistry,
  }: { collections?: Record<string, CollectionConfig> } = {},
): Promise<Record<string, unknown>[]> {
  const fields = populate.flatMap(
    (name) => relationshipField(config, name) ?? [],
  );
  const uploads = populate.flatMap((name) => {
    const field = populatableField(config, name);
    return field?.type === "upload" ? [field] : [];
  });
  const images = await loadImages(
    uploads.flatMap((field) =>
      documents.flatMap((document) => {
        const id = (document.data as Record<string, unknown>)[field.name];
        return typeof id === "string" ? [id] : [];
      }),
    ),
  );

  const wanted = new Map<string, Set<string>>();
  for (const field of fields) {
    const ids = wanted.get(field.to) ?? new Set<string>();
    for (const document of documents) {
      const value = (document.data as Record<string, unknown>)[field.name];
      for (const id of Array.isArray(value) ? value : [value]) {
        if (typeof id === "string") ids.add(id);
      }
    }
    wanted.set(field.to, ids);
  }

  const targets = new Map<string, Map<string, Target>>();
  await Promise.all(
    [...wanted].map(async ([to, ids]) => {
      const target = collections[to];
      const found = new Map<string, Target>();
      targets.set(to, found);
      if (!target || !(await hasReadAccess(roleSlugs, target))) return;
      const rows = await prisma.document.findMany({
        where: { collection: to, status: "PUBLISHED", id: { in: [...ids] } },
      });
      for (const row of rows) {
        found.set(row.id, {
          siteId: row.siteId,
          json: documentToJson(target, row),
        });
      }
    }),
  );

  return documents.map((document) => {
    const json: Record<string, unknown> = documentToJson(config, document);
    // Only targets on the document's own site (docs/MULTI_SITE_PLAN.md
    // §3): writes already refuse others, this covers older data.
    const lookup = (found: Map<string, Target>, id: unknown) => {
      const target = typeof id === "string" ? found.get(id) : undefined;
      return target?.siteId === document.siteId ? target.json : undefined;
    };
    for (const field of fields) {
      const found = targets.get(field.to)!;
      const value = json[field.name];
      if (field.many) {
        if (Array.isArray(value)) {
          json[field.name] = value.flatMap((id) => lookup(found, id) ?? []);
        }
      } else if (value !== undefined) {
        json[field.name] = lookup(found, value) ?? null;
      }
    }
    for (const field of uploads) {
      const value = json[field.name];
      if (value !== undefined) {
        json[field.name] =
          typeof value === "string" ? (images.get(value) ?? null) : null;
      }
    }
    return json;
  });
}

/**
 * The public fields of the images `ids` name, in one query
 * (docs/UPLOAD_REFERENCES_PLAN.md §5). No status check: Media has none,
 * and the file's URL is public from the moment it's uploaded. Who
 * uploaded it (`uploaderId`) stays out: that isn't public.
 */
export async function loadImages(ids: string[]) {
  const images = new Map<
    string,
    {
      id: string;
      url: string;
      alt: string | null;
      filename: string;
      mimeType: string;
      size: number;
    }
  >();
  if (ids.length === 0) return images;
  const rows = await prisma.media.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: {
      id: true,
      url: true,
      alt: true,
      filename: true,
      mimeType: true,
      size: true,
    },
  });
  for (const row of rows) images.set(row.id, row);
  return images;
}
