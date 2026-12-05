// Reference targets must exist (docs/RELATIONSHIPS_PLAN.md §2,
// docs/UPLOAD_REFERENCES_PLAN.md §1): a relationship's id has to be a
// Document in the field's `to` collection, in any status, and an
// upload's a Media row. Writes check inside their transaction and lock
// the targets FOR SHARE, so a concurrent delete (FOR UPDATE) either waits
// for this write to commit or has already removed the target, which this
// check then reports.

import { Prisma, type PrismaClient } from "@prisma/client";
import { collectionRegistry } from "@/collections/registry";
import { documentTitle } from "@/collections/title";
import type { CollectionConfig } from "@/collections/types";
import { blockConfigs } from "@/components/blocks/configs";
import type { BlockConfig } from "@/components/blocks/define";
import {
  collectReferences,
  containmentPattern,
  referencePaths,
  type Reference,
  type ReferenceTarget,
} from "@/fields/references";
import type { Field } from "@/fields/types";
import { UserError } from "./form-errors";

type Client = PrismaClient | Prisma.TransactionClient;

/** One key per target: a collection's slug, or Media (no slug starts with \0). */
function targetKey(target: ReferenceTarget): string {
  return target.kind === "media" ? "\u0000media" : target.collection;
}

/**
 * The references whose target doesn't exist: one query per collection,
 * and one for Media (docs/UPLOAD_REFERENCES_PLAN.md §1).
 */
export async function missingReferences(
  client: Client,
  references: readonly Reference[],
  { lock = false }: { lock?: boolean } = {},
): Promise<Reference[]> {
  const byTarget = new Map<
    string,
    { target: ReferenceTarget; ids: Set<string> }
  >();
  for (const { target, id } of references) {
    const key = targetKey(target);
    if (!byTarget.has(key)) byTarget.set(key, { target, ids: new Set() });
    byTarget.get(key)!.ids.add(id);
  }

  const forShare = lock ? Prisma.sql`FOR SHARE` : Prisma.empty;
  const found = new Set<string>();
  for (const [key, { target, ids }] of byTarget) {
    const rows =
      target.kind === "media"
        ? await client.$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "Media" WHERE "id" = ANY(${[...ids]})
            ${forShare}`
        : await client.$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "Document"
            WHERE "collection" = ${target.collection} AND "id" = ANY(${[...ids]})
            ${forShare}`;
    for (const row of rows) found.add(`${key}\u0000${row.id}`);
  }

  return references.filter(
    ({ target, id }) => !found.has(`${targetKey(target)}\u0000${id}`),
  );
}

/**
 * `category: no Category with id "x"` (the target collection's label),
 * or `cover: no Media with id "x"`.
 */
export function describeMissing({ target, id, path }: Reference): string {
  const label =
    target.kind === "media"
      ? "Media"
      : Object.hasOwn(collectionRegistry, target.collection)
        ? collectionRegistry[target.collection].label
        : target.collection;
  return `${path}: no ${label} with id "${id}"`;
}

/**
 * Throws a UserError naming every relationship in `data` whose target
 * doesn't exist. Call inside the write's transaction.
 */
export async function assertReferencesExist(
  tx: Prisma.TransactionClient,
  fields: readonly Field[],
  data: unknown,
): Promise<void> {
  const references = collectReferences(fields, data);
  if (references.length === 0) return;

  const missing = await missingReferences(tx, references, { lock: true });
  if (missing.length > 0) {
    throw new UserError(missing.map(describeMissing).join("; "));
  }
}

// --- Delete protection (docs/RELATIONSHIPS_PLAN.md §3,
// docs/UPLOAD_REFERENCES_PLAN.md §3) ---

/** What is being deleted: a collection's document, or a Media row. */
export type DeleteTarget =
  | { kind: "document"; id: string; collection: string }
  | { kind: "media"; id: string };

function referenceTarget(target: DeleteTarget): ReferenceTarget {
  return target.kind === "media"
    ? { kind: "media" }
    : { kind: "document", collection: target.collection };
}

export type Referrer =
  | { kind: "document"; id: string; collection: string; title: string }
  | { kind: "block"; id: string; pageId: string; pageTitle: string };

export type Configs = {
  collections: readonly CollectionConfig[];
  blocks: Readonly<Record<string, BlockConfig>>;
};

const defaultConfigs = (): Configs => ({
  collections: Object.values(collectionRegistry),
  blocks: blockConfigs,
});

/** `data @> p1 OR data @> p2 ...`, one pattern per place a reference can be. */
function containsAny(column: Prisma.Sql, patterns: unknown[]): Prisma.Sql {
  return Prisma.join(
    patterns.map((p) => Prisma.sql`${column} @> ${JSON.stringify(p)}::jsonb`),
    " OR ",
  );
}

/** Documents and page blocks whose data references `target`. */
export async function findReferrers(
  tx: Prisma.TransactionClient,
  target: DeleteTarget,
  { collections, blocks }: Configs = defaultConfigs(),
): Promise<Referrer[]> {
  const referrers: Referrer[] = [];
  const to = referenceTarget(target);

  for (const config of collections) {
    const patterns = referencePaths(config.fields, to, blocks).map((path) =>
      containmentPattern(path, target.id),
    );
    if (patterns.length === 0) continue;
    const rows = await tx.$queryRaw<
      { id: string; slug: string | null; data: unknown }[]
    >`
      SELECT "id", "slug", "data" FROM "Document"
      WHERE "collection" = ${config.slug} AND "id" <> ${target.id}
        AND (${containsAny(Prisma.sql`"data"`, patterns)})
      ORDER BY "createdAt"`;
    for (const row of rows) {
      referrers.push({
        kind: "document",
        id: row.id,
        collection: config.slug,
        title: documentTitle(config, row),
      });
    }
  }

  for (const [key, block] of Object.entries(blocks)) {
    const patterns = referencePaths(block.fields, to, blocks).map((path) =>
      containmentPattern(path, target.id),
    );
    if (patterns.length === 0) continue;
    const rows = await tx.$queryRaw<
      { id: string; pageId: string; pageTitle: string }[]
    >`
      SELECT b."id", b."pageId", p."title" AS "pageTitle"
      FROM "Block" b
      JOIN "Component" c ON c."id" = b."componentId"
      JOIN "Page" p ON p."id" = b."pageId"
      WHERE c."key" = ${key} AND (${containsAny(Prisma.sql`b."data"`, patterns)})
      ORDER BY b."createdAt"`;
    for (const row of rows) referrers.push({ kind: "block", ...row });
  }

  return referrers;
}

const NAMED_REFERRERS = 5;

function describeReferrer(referrer: Referrer, configs: Configs): string {
  if (referrer.kind === "block") return `Page "${referrer.pageTitle}" (block)`;
  const config = configs.collections.find(
    (c) => c.slug === referrer.collection,
  );
  return `${config?.label ?? referrer.collection} "${referrer.title}"`;
}

/**
 * Locks `target` FOR UPDATE and throws a UserError naming what still
 * references it. Call inside the delete's transaction, before deleting:
 * a concurrent write holding the target FOR SHARE (assertReferencesExist)
 * finishes first and is then found here, or waits and then finds no
 * target.
 */
export async function assertNotReferenced(
  tx: Prisma.TransactionClient,
  target: DeleteTarget,
  configs: Configs = defaultConfigs(),
): Promise<void> {
  if (target.kind === "media") {
    await tx.$queryRaw`
      SELECT "id" FROM "Media" WHERE "id" = ${target.id} FOR UPDATE`;
  } else {
    await tx.$queryRaw`
      SELECT "id" FROM "Document" WHERE "id" = ${target.id} FOR UPDATE`;
  }

  const referrers = await findReferrers(tx, target, configs);
  if (referrers.length === 0) return;

  const named = referrers
    .slice(0, NAMED_REFERRERS)
    .map((r) => describeReferrer(r, configs));
  const rest = referrers.length - named.length;
  const list =
    rest > 0
      ? `${named.join(", ")} and ${rest} more`
      : named.length > 1
        ? `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`
        : named[0];
  throw new UserError(
    `Can't delete: used by ${list}. Remove those references first.`,
  );
}
