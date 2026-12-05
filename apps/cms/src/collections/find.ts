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
 * One page of a collection's published documents, newest first. A
 * `where` filter is a single `data @> pattern` (served by the
 * `Document_data_idx` GIN index), which Prisma's Json filters don't
 * generate, so the page's ids come from raw SQL and the rows from
 * `findMany`.
 */
export async function listDocuments(
  config: CollectionConfig,
  { page, pageSize, where }: Pick<ListQuery, "page" | "pageSize" | "where">,
): Promise<{ documents: Document[]; total: number }> {
  const filter =
    Object.keys(where).length === 0
      ? Prisma.empty
      : Prisma.sql`AND data @> ${JSON.stringify(wherePattern(config, where))}::jsonb`;
  const matching = Prisma.sql`
    FROM "Document"
    WHERE collection = ${config.slug} AND status = 'PUBLISHED' ${filter}`;

  const [rows, [{ total }]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id ${matching}
      ORDER BY "updatedAt" DESC, id DESC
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

type Json = ReturnType<typeof documentToJson>;

/**
 * `documents` as API JSON, with each `populate` field's ids replaced by
 * the related documents (one level deep: those keep their own ids). A
 * target that isn't published, doesn't exist, or sits in a collection
 * the caller can't read becomes `null`, or is dropped from a `many`
 * list. One query per target collection for the whole page.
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

  const targets = new Map<string, Map<string, Json>>();
  await Promise.all(
    [...wanted].map(async ([to, ids]) => {
      const target = collections[to];
      const found = new Map<string, Json>();
      targets.set(to, found);
      if (!target || !(await hasReadAccess(roleSlugs, target))) return;
      const rows = await prisma.document.findMany({
        where: { collection: to, status: "PUBLISHED", id: { in: [...ids] } },
      });
      for (const row of rows) found.set(row.id, documentToJson(target, row));
    }),
  );

  return documents.map((document) => {
    const json: Record<string, unknown> = documentToJson(config, document);
    for (const field of fields) {
      const found = targets.get(field.to)!;
      const value = json[field.name];
      if (field.many) {
        if (Array.isArray(value)) {
          json[field.name] = value.flatMap((id) =>
            typeof id === "string" && found.has(id) ? [found.get(id)!] : [],
          );
        }
      } else if (value !== undefined) {
        json[field.name] =
          typeof value === "string" ? (found.get(value) ?? null) : null;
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
async function loadImages(ids: string[]) {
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
