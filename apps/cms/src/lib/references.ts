// Reference targets must exist (docs/RELATIONSHIPS_PLAN.md §2,
// docs/UPLOAD_REFERENCES_PLAN.md §1): a relationship's id has to be a
// Document in the field's `to` collection, in any status, on the
// writer's site (docs/MULTI_SITE_PLAN.md §3), and an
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
import type { SiteConfig } from "@/sites/define";
import { siteRegistry } from "@/sites/registry";
import { settingsFields } from "@/sites/settings-fields";
import { UserError } from "./form-errors";

type Client = PrismaClient | Prisma.TransactionClient;

/** One key per target: a collection's slug, or Media (no slug starts with \0). */
function targetKey(target: ReferenceTarget): string {
  return target.kind === "media" ? "\u0000media" : target.collection;
}

/** A reference whose target can't be used: missing, or on another site. */
export type MissingReference = { reference: Reference; otherSite: boolean };

/**
 * The references whose target doesn't exist: one query per collection,
 * and one for Media (docs/UPLOAD_REFERENCES_PLAN.md §1). With `siteId`, a
 * document on another site doesn't count either (docs/MULTI_SITE_PLAN.md
 * §3); Media is shared, so an image needs no site check.
 */
export async function missingReferences(
  client: Client,
  references: readonly Reference[],
  { lock = false, siteId }: { lock?: boolean; siteId?: string } = {},
): Promise<MissingReference[]> {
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
  // Target key + id → the target's site (null for Media).
  const found = new Map<string, string | null>();
  for (const [key, { target, ids }] of byTarget) {
    const rows =
      target.kind === "media"
        ? await client.$queryRaw<{ id: string; siteId: null }[]>`
            SELECT "id", NULL AS "siteId" FROM "Media"
            WHERE "id" = ANY(${[...ids]})
            ${forShare}`
        : await client.$queryRaw<{ id: string; siteId: string }[]>`
            SELECT "id", "siteId" FROM "Document"
            WHERE "collection" = ${target.collection} AND "id" = ANY(${[...ids]})
            ${forShare}`;
    for (const row of rows) found.set(`${key}\u0000${row.id}`, row.siteId);
  }

  return references.flatMap((reference): MissingReference[] => {
    const key = `${targetKey(reference.target)}\u0000${reference.id}`;
    if (!found.has(key)) return [{ reference, otherSite: false }];
    const targetSite = found.get(key);
    return siteId !== undefined && targetSite !== null && targetSite !== siteId
      ? [{ reference, otherSite: true }]
      : [];
  });
}

/**
 * `category: no Category with id "x"` (the target collection's label),
 * `cover: no Media with id "x"`, or `category: Category "x" is not on
 * this site`.
 */
export function describeMissing({
  reference: { target, id, path },
  otherSite,
}: MissingReference): string {
  const label =
    target.kind === "media"
      ? "Media"
      : Object.hasOwn(collectionRegistry, target.collection)
        ? collectionRegistry[target.collection].label
        : target.collection;
  return otherSite
    ? `${path}: ${label} "${id}" is not on this site`
    : `${path}: no ${label} with id "${id}"`;
}

/**
 * Throws a UserError naming every reference in `data` whose target
 * doesn't exist, or (for a relationship) is on a site other than
 * `siteId`, the writing page's or document's. Call inside the write's
 * transaction.
 */
export async function assertReferencesExist(
  tx: Prisma.TransactionClient,
  fields: readonly Field[],
  data: unknown,
  siteId: string,
): Promise<void> {
  const references = collectReferences(fields, data);
  if (references.length === 0) return;

  const missing = await missingReferences(tx, references, {
    lock: true,
    siteId,
  });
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
  | { kind: "block"; id: string; pageId: string; pageTitle: string }
  // A page's share image, a column of its own (docs/SEO_PLAN.md §1).
  | { kind: "page"; id: string; pageTitle: string }
  // A site's settings, e.g. its default share image (docs/SEO_PLAN.md §2).
  | { kind: "site"; id: string; name: string };

export type Configs = {
  collections: readonly CollectionConfig[];
  blocks: Readonly<Record<string, BlockConfig>>;
  /** Sites whose settings can hold images (docs/SEO_PLAN.md §2). */
  sites?: readonly SiteConfig[];
};

const defaultConfigs = (): Configs => ({
  collections: Object.values(collectionRegistry),
  blocks: blockConfigs,
  sites: Object.values(siteRegistry),
});

/** `data @> p1 OR data @> p2 ...`, one pattern per place a reference can be. */
function containsAny(column: Prisma.Sql, patterns: unknown[]): Prisma.Sql {
  return Prisma.join(
    patterns.map((p) => Prisma.sql`${column} @> ${JSON.stringify(p)}::jsonb`),
    " OR ",
  );
}

/**
 * Documents, page blocks, pages (their share image) and site settings
 * that reference `target`.
 */
export async function findReferrers(
  tx: Prisma.TransactionClient,
  target: DeleteTarget,
  { collections, blocks, sites = [] }: Configs = defaultConfigs(),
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

  if (target.kind === "media") {
    const pages = await tx.page.findMany({
      where: { seoImageId: target.id },
      select: { id: true, title: true },
      orderBy: { createdAt: "asc" },
    });
    for (const page of pages) {
      referrers.push({ kind: "page", id: page.id, pageTitle: page.title });
    }
  }

  for (const site of sites) {
    const patterns = referencePaths(settingsFields(site), to, blocks).map(
      (path) => containmentPattern(path, target.id),
    );
    if (patterns.length === 0) continue;
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Site"
      WHERE "slug" = ${site.slug} AND "settings" IS NOT NULL
        AND (${containsAny(Prisma.sql`"settings"`, patterns)})`;
    for (const row of rows) {
      referrers.push({ kind: "site", id: row.id, name: site.name });
    }
  }

  return referrers;
}

const NAMED_REFERRERS = 5;

function describeReferrer(referrer: Referrer, configs: Configs): string {
  if (referrer.kind === "block") return `Page "${referrer.pageTitle}" (block)`;
  if (referrer.kind === "page") {
    return `Page "${referrer.pageTitle}" (share image)`;
  }
  if (referrer.kind === "site") return `Site "${referrer.name}" settings`;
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
