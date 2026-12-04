// Relationship targets must exist (docs/RELATIONSHIPS_PLAN.md §2): a
// referenced id has to be a Document in the field's `to` collection, in
// any status. Writes check inside their transaction and lock the targets
// FOR SHARE, so a concurrent delete (FOR UPDATE, phase 3) either waits
// for this write to commit or has already removed the target, which this
// check then reports.

import { Prisma, type PrismaClient } from "@prisma/client";
import { collectionRegistry } from "@/collections/registry";
import { collectReferences, type Reference } from "@/fields/references";
import type { Field } from "@/fields/types";
import { UserError } from "./form-errors";

type Client = PrismaClient | Prisma.TransactionClient;

/** The references whose target doesn't exist. One query per collection. */
export async function missingReferences(
  client: Client,
  references: readonly Reference[],
  { lock = false }: { lock?: boolean } = {},
): Promise<Reference[]> {
  const byCollection = new Map<string, Set<string>>();
  for (const { to, id } of references) {
    if (!byCollection.has(to)) byCollection.set(to, new Set());
    byCollection.get(to)!.add(id);
  }

  const found = new Set<string>();
  for (const [to, idSet] of byCollection) {
    const rows = await client.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Document"
      WHERE "collection" = ${to} AND "id" = ANY(${[...idSet]})
      ${lock ? Prisma.sql`FOR SHARE` : Prisma.empty}`;
    for (const row of rows) found.add(`${to}\u0000${row.id}`);
  }

  return references.filter(({ to, id }) => !found.has(`${to}\u0000${id}`));
}

/** `category: no Category with id "x"`, in the target collection's label. */
export function describeMissing({ to, id, path }: Reference): string {
  const label = Object.hasOwn(collectionRegistry, to)
    ? collectionRegistry[to].label
    : to;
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
