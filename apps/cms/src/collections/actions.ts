"use server";

// Generic Document server actions (docs/COLLECTIONS_PLAN.md §4 phase 4).
// One create/update/delete per collection instead of hand-writing them
// per content type, the same way src/app/admin/sites/[site]/pages/actions.ts writes
// Page/Block directly — the collection's config is what makes this
// generic (validation shape, slug field, access keys), not the Prisma
// call underneath.

import type { ContentStatus, Prisma } from "@prisma/client";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import { assertNotReferenced, assertReferencesExist } from "@/lib/references";
import { siteCollection } from "@/sites/registry";
import { ensureSite } from "@/sites/site";
import { validateDocumentData } from "./validation";
import { getCollectionConfig } from "./registry";
import { requireCollectionAccess } from "./access";
import type { CollectionConfig } from "./types";

function parseDocumentData(config: CollectionConfig, input: unknown) {
  const result = validateDocumentData(config, input);
  if (!result.ok) {
    throw new UserError(
      `Invalid data for collection "${config.slug}": ${result.message}`,
    );
  }
  return result.data as Prisma.InputJsonObject;
}

function slugFromData(
  config: CollectionConfig,
  data: Prisma.InputJsonObject,
): string | null {
  if (!config.slugField) return null;
  const value = data[config.slugField];
  return typeof value === "string" ? value : null;
}

/**
 * Rejects a write that would collide with an existing Document on a
 * `unique` field, within the site (docs/MULTI_SITE_PLAN.md §3).
 */
async function assertUniqueFields(
  config: CollectionConfig,
  siteId: string,
  data: Prisma.InputJsonObject,
  excludeId?: string,
) {
  for (const field of config.fields) {
    if (!field.unique) continue;
    const value = data[field.name];
    if (value === undefined || value === null) continue;

    const existing = await prisma.document.findFirst({
      where: {
        siteId,
        collection: config.slug,
        id: excludeId ? { not: excludeId } : undefined,
        data: { path: [field.name], equals: value },
      },
      select: { id: true },
    });

    if (existing) {
      throw new UserError(
        `"${field.label ?? field.name}" must be unique — "${String(value)}" is already in use`,
      );
    }
  }
}

/**
 * `siteSlug` is bound by the admin route, never read from the form
 * (docs/MULTI_SITE_PLAN.md §3), and the collection must be on that site.
 */
export async function createDocument(
  siteSlug: string,
  collectionSlug: string,
  input: unknown,
) {
  const config = getCollectionConfig(collectionSlug);
  const session = await requireCollectionAccess(config, "create");
  siteCollection(siteSlug, collectionSlug);

  const data = parseDocumentData(config, input);
  const site = await ensureSite(siteSlug);
  await assertUniqueFields(config, site.id, data);

  // Targets checked and locked in the same transaction as the write
  // (docs/RELATIONSHIPS_PLAN.md §2), and on the same site.
  return prisma.$transaction(async (tx) => {
    await assertReferencesExist(tx, config.fields, data, site.id);
    return tx.document.create({
      data: {
        siteId: site.id,
        collection: config.slug,
        slug: slugFromData(config, data),
        data,
        authorId: session.user.id,
      },
    });
  });
}

export async function updateDocument(id: string, input: unknown) {
  const existing = await prisma.document.findUniqueOrThrow({ where: { id } });
  const config = getCollectionConfig(existing.collection);
  await requireCollectionAccess(config, "update");

  const data = parseDocumentData(config, input);
  await assertUniqueFields(config, existing.siteId, data, id);

  return prisma.$transaction(async (tx) => {
    await assertReferencesExist(tx, config.fields, data, existing.siteId);
    return tx.document.update({
      where: { id },
      data: {
        slug: slugFromData(config, data),
        data,
      },
    });
  });
}

/**
 * Gated on access.update rather than a separate publish permission,
 * matching setPageStatus's precedent (src/app/admin/sites/[site]/pages/actions.ts) —
 * no collection has a real distinction between "edit" and "publish" yet.
 */
export async function setDocumentStatus(id: string, status: ContentStatus) {
  const existing = await prisma.document.findUniqueOrThrow({ where: { id } });
  const config = getCollectionConfig(existing.collection);
  await requireCollectionAccess(config, "update");

  return prisma.document.update({ where: { id }, data: { status } });
}

export async function deleteDocument(id: string) {
  const existing = await prisma.document.findUniqueOrThrow({ where: { id } });
  const config = getCollectionConfig(existing.collection);
  await requireCollectionAccess(config, "delete");

  // Refused while anything still references it (docs/RELATIONSHIPS_PLAN.md
  // §3), checked under a FOR UPDATE lock in the delete's transaction.
  await prisma.$transaction(async (tx) => {
    await assertNotReferenced(tx, {
      kind: "document",
      id,
      collection: existing.collection,
    });
    await tx.document.delete({ where: { id } });
  });
}
