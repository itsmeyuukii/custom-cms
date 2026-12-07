// Stored-content check (docs/TYPED_CONFIG_PLAN.md §5). Block and
// collection field configs live in code, so stored data can drift from
// them: a renamed prop, a stricter rule, a removed block. Writes are
// validated, reads aren't, so this checks every stored Block and
// Document against the current configs and lists what fails. It runs
// in CI and in the Vercel build (`npm run check:content`), so a deploy
// whose code doesn't match the data never goes live.

import { isBlockKey, blockConfigs } from "@/components/blocks/configs";
import { collectionRegistry } from "@/collections/registry";
import { validateDocumentData } from "@/collections/validation";
import { validateBlockData } from "@/fields/validation";
import { collectReferences, type Reference } from "@/fields/references";
import { prisma } from "./prisma";
import { describeMissing, missingReferences } from "./references";
import type { SiteConfig } from "@/sites/define";
import { getSiteConfig, siteRegistry } from "@/sites/registry";
import { validateSiteSettings } from "@/sites/settings";

export type ContentProblem =
  | {
      kind: "block";
      id: string;
      pageId: string;
      component: string;
      message: string;
    }
  | { kind: "document"; id: string; collection: string; message: string }
  | { kind: "site"; id: string; slug: string; message: string }
  | {
      kind: "draft";
      id: string;
      message: string;
      pageId?: string;
      documentId?: string;
    };

const BATCH_SIZE = 500;

function blockProblem(key: string, data: unknown): string | undefined {
  if (!isBlockKey(key)) return `Unknown component "${key}"`;
  const result = validateBlockData(blockConfigs[key], data);
  return result.ok ? undefined : result.message;
}

function documentProblem(
  collection: string,
  data: unknown,
  site: SiteConfig | null,
) {
  if (!Object.hasOwn(collectionRegistry, collection)) {
    return `Unknown collection "${collection}"`;
  }
  // docs/MULTI_SITE_PLAN.md §6. A document on a site that's gone from
  // code isn't checked against it: the site itself is reported.
  if (site && !site.collections.includes(collection)) {
    return `Collection "${collection}" is not on site "${site.slug}"`;
  }
  const result = validateDocumentData(collectionRegistry[collection], data);
  return result.ok ? undefined : result.message;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A page snapshot's first failing block, checked with draft rules. */
function pageDraftProblem(snapshot: unknown): string | undefined {
  const blocks = isObject(snapshot) ? snapshot.blocks : undefined;
  if (!Array.isArray(blocks)) return "Snapshot has no blocks list";
  for (const [index, block] of blocks.entries()) {
    const key = isObject(block) ? block.component : undefined;
    if (typeof key !== "string") return `Block ${index + 1}: no component`;
    if (!isBlockKey(key)) {
      return `Block ${index + 1}: Unknown component "${key}"`;
    }
    const result = validateBlockData(blockConfigs[key], block.data, {
      draft: true,
    });
    if (!result.ok) return `Block ${index + 1} (${key}): ${result.message}`;
  }
  return undefined;
}

function documentDraftProblem(collection: string, snapshot: unknown) {
  if (!Object.hasOwn(collectionRegistry, collection)) {
    return `Unknown collection "${collection}"`;
  }
  const result = validateDocumentData(
    collectionRegistry[collection],
    snapshot,
    { draft: true },
  );
  return result.ok ? undefined : result.message;
}

/**
 * The newest version of each page and document, when it's a draft
 * (docs/ADMIN_UI_PLAN.md §5): the one the editor opens and publishes.
 */
async function draftProblems(): Promise<ContentProblem[]> {
  const newest = await prisma.version.findMany({
    distinct: ["pageId", "documentId"],
    orderBy: [
      { pageId: "asc" },
      { documentId: "asc" },
      { createdAt: "desc" },
      { id: "desc" },
    ],
    select: { id: true, kind: true },
  });
  const ids = newest.filter((v) => v.kind === "DRAFT").map((v) => v.id);
  const problems: ContentProblem[] = [];
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const drafts = await prisma.version.findMany({
      where: { id: { in: ids.slice(i, i + BATCH_SIZE) } },
      select: {
        id: true,
        snapshot: true,
        pageId: true,
        documentId: true,
        document: { select: { collection: true } },
      },
      orderBy: { id: "asc" },
    });
    for (const draft of drafts) {
      if (draft.pageId) {
        const message = pageDraftProblem(draft.snapshot);
        if (message) {
          problems.push({
            kind: "draft",
            id: draft.id,
            pageId: draft.pageId,
            message,
          });
        }
      } else if (draft.documentId && draft.document) {
        const message = documentDraftProblem(
          draft.document.collection,
          draft.snapshot,
        );
        if (message) {
          problems.push({
            kind: "draft",
            id: draft.id,
            documentId: draft.documentId,
            message,
          });
        }
      }
    }
  }
  return problems;
}

type ProblemTarget =
  | Omit<Extract<ContentProblem, { kind: "block" }>, "message">
  | Omit<Extract<ContentProblem, { kind: "document" }>, "message">;

/**
 * Every stored Block and Document (any status) that fails its config, or
 * references a document that doesn't exist (docs/RELATIONSHIPS_PLAN.md
 * §6). References are only checked on rows that pass validation. Also
 * every Site row whose site is no longer in code, and every document in a
 * collection its site doesn't have (docs/MULTI_SITE_PLAN.md §6), and
 * every site's stored settings (docs/BLOCK_LIBRARIES_PLAN.md §2), and
 * the newest draft of each page and document, with draft rules.
 */
export async function checkStoredContent({
  sites = siteRegistry,
}: { sites?: Record<string, SiteConfig> } = {}): Promise<ContentProblem[]> {
  const problems: ContentProblem[] = [];

  // Site row id → its config, or null when the site is gone from code.
  const siteConfigs = new Map<string, SiteConfig | null>();
  for (const { settings, ...row } of await prisma.site.findMany({
    select: { id: true, slug: true, settings: true },
    orderBy: { slug: "asc" },
  })) {
    const site = getSiteConfig(row.slug, sites);
    siteConfigs.set(row.id, site);
    if (!site) {
      problems.push({
        kind: "site",
        ...row,
        message: `Site "${row.slug}" is not in the site registry: its pages and documents are orphaned`,
      });
    } else if (settings !== null) {
      const result = validateSiteSettings(site, settings);
      if (!result.ok) {
        problems.push({
          kind: "site",
          ...row,
          message: `Settings: ${result.message}`,
        });
      }
    }
  }
  // Every reference, with the row it came from; checked in one pass.
  const references = new Map<Reference, ProblemTarget>();

  for (let cursor: string | undefined; ;) {
    const blocks = await prisma.block.findMany({
      select: { id: true, pageId: true, data: true, component: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    for (const block of blocks) {
      const target = {
        kind: "block" as const,
        id: block.id,
        pageId: block.pageId,
        component: block.component.key,
      };
      const message = blockProblem(target.component, block.data);
      if (message) {
        problems.push({ ...target, message });
      } else if (isBlockKey(target.component)) {
        const { fields } = blockConfigs[target.component];
        for (const reference of collectReferences(fields, block.data)) {
          references.set(reference, target);
        }
      }
    }
    if (blocks.length < BATCH_SIZE) break;
    cursor = blocks[blocks.length - 1].id;
  }

  for (let cursor: string | undefined; ;) {
    const documents = await prisma.document.findMany({
      select: { id: true, siteId: true, collection: true, data: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    for (const document of documents) {
      const target = {
        kind: "document" as const,
        id: document.id,
        collection: document.collection,
      };
      const message = documentProblem(
        document.collection,
        document.data,
        siteConfigs.get(document.siteId) ?? null,
      );
      if (message) {
        problems.push({ ...target, message });
      } else {
        const { fields } = collectionRegistry[document.collection];
        for (const reference of collectReferences(fields, document.data)) {
          references.set(reference, target);
        }
      }
    }
    if (documents.length < BATCH_SIZE) break;
    cursor = documents[documents.length - 1].id;
  }

  // One message per row, listing each missing target.
  const missing = new Map<ProblemTarget, string[]>();
  for (const problem of await missingReferences(prisma, [
    ...references.keys(),
  ])) {
    const target = references.get(problem.reference)!;
    missing.set(target, [
      ...(missing.get(target) ?? []),
      describeMissing(problem),
    ]);
  }
  for (const [target, messages] of missing) {
    problems.push({ ...target, message: messages.join("; ") });
  }

  problems.push(...(await draftProblems()));

  return problems;
}
