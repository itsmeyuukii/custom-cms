// Versions of a page or a document (docs/ADMIN_UI_PLAN.md §5). A version
// is a snapshot of the whole edit form: a DRAFT (saved, not live) or what
// was PUBLISHED. The newest versions are kept, older ones pruned on save.
//
// Order is (createdAt, id), newest first: cuids grow within a process, so
// two saves in the same millisecond still have an order.

import type { Prisma, VersionKind } from "@prisma/client";
import { prisma } from "./prisma";

export const MAX_VERSIONS = 100;

/** Whose versions: a page's or a document's. */
export type VersionTarget = { pageId: string } | { documentId: string };

type Db = Prisma.TransactionClient | typeof prisma;

const newestFirst = [
  { createdAt: "desc" },
  { id: "desc" },
] as const satisfies Prisma.VersionOrderByWithRelationInput[];

/** Stores a version, then prunes all but the newest `keep`. */
export async function saveVersion(
  db: Db,
  target: VersionTarget,
  kind: VersionKind,
  snapshot: Prisma.InputJsonValue,
  authorId: string | null,
  { keep = MAX_VERSIONS }: { keep?: number } = {},
) {
  const version = await db.version.create({
    data: { ...target, kind, snapshot, authorId },
  });
  const stale = await db.version.findMany({
    where: target,
    orderBy: newestFirst,
    skip: keep,
    select: { id: true },
  });
  if (stale.length > 0) {
    await db.version.deleteMany({
      where: { id: { in: stale.map((v) => v.id) } },
    });
  }
  return version;
}

/**
 * The draft the editor opens: the newest version, if it's a draft (so
 * newer than anything published since). Null when what's live is current.
 */
export async function currentDraft(target: VersionTarget) {
  const newest = await prisma.version.findFirst({
    where: target,
    orderBy: newestFirst,
  });
  return newest?.kind === "DRAFT" ? newest : null;
}

/** Deletes the drafts saved since the last publish (all, if never). */
export async function discardDraft(target: VersionTarget, db: Db = prisma) {
  const versions = await db.version.findMany({
    where: target,
    orderBy: newestFirst,
    select: { id: true, kind: true },
  });
  const lastPublished = versions.findIndex((v) => v.kind === "PUBLISHED");
  const newer =
    lastPublished === -1 ? versions : versions.slice(0, lastPublished);
  await db.version.deleteMany({
    where: { id: { in: newer.map((v) => v.id) } },
  });
}

/** The versions, newest first, with who saved each. */
export async function listVersions(target: VersionTarget) {
  const versions = await prisma.version.findMany({
    where: target,
    orderBy: newestFirst,
    include: { author: { select: { name: true, email: true } } },
  });
  return versions.map(({ author, ...version }) => ({
    ...version,
    authorName: author ? (author.name ?? author.email) : null,
  }));
}

/** One version, only if it belongs to `target`. */
export function findVersion(target: VersionTarget, id: string) {
  return prisma.version.findFirst({ where: { ...target, id } });
}
