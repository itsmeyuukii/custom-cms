// The draft endpoint a site reads in Draft Mode (docs/SITE_PREVIEW_PLAN.md
// §2). Unlike the public API (./api.ts) it serves drafts, so it fails
// closed: every request carries the site's preview secret as a bearer
// token, and a site without a secret configured gets nothing.

import { constantTimeEqual } from "@custom-cms/preview";
import { populateDocuments } from "@/collections/find";
import { parsePopulate } from "@/collections/query";
import { collectionRegistry } from "@/collections/registry";
import type { CollectionConfig } from "@/collections/types";
import type { BlockConfig } from "@/components/blocks/define";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { currentDraft } from "@/lib/versions";
import type { SiteConfig } from "./define";
import { withSeoImage } from "./page-seo";
import { snapshotBlocks } from "./preview";
import { getSiteConfig, siteRegistry } from "./registry";
import { resolvePageBlocks } from "./resolve";
import { findSiteId } from "./site";

/** The env var holding a site's preview secret: PREVIEW_SECRET_<SITE>. */
export function previewSecretEnv(siteSlug: string): string {
  return `PREVIEW_SECRET_${siteSlug.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
}

/** The site's preview secret, or undefined when none is configured. */
export function previewSecret(siteSlug: string): string | undefined {
  return process.env[previewSecretEnv(siteSlug)] || undefined;
}

function authorized(request: Request, secret: string | undefined): boolean {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return !!secret && !!token && constantTimeEqual(token, secret);
}

function noStore(response: Response): Response {
  response.headers.set("cache-control", "no-store");
  return response;
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/**
 * A page in any status, as its newest draft when it has one, else its
 * rows, without hidden blocks; references resolved from drafts too.
 */
export async function previewPageResponse(
  siteSlug: string,
  slug: string,
  request: Request,
  {
    sites = siteRegistry,
    collections,
    blocks,
  }: {
    sites?: Record<string, SiteConfig>;
    collections?: Record<string, CollectionConfig>;
    blocks?: Readonly<Record<string, BlockConfig>>;
  } = {},
): Promise<Response> {
  const site = getSiteConfig(siteSlug, sites);
  if (!site || !authorized(request, previewSecret(site.slug))) {
    return noStore(
      apiError("UNAUTHORIZED", "A valid preview secret is required", 401),
    );
  }
  const siteId = await findSiteId(site.slug);
  const page = siteId
    ? await prisma.page.findUnique({
        where: { siteId_slug: { siteId, slug } },
        include: {
          blocks: {
            where: { hidden: false },
            orderBy: { order: "asc" },
            include: { component: true },
          },
        },
      })
    : null;
  if (!siteId || !page) {
    return noStore(apiError("PAGE_NOT_FOUND", "Page not found", 404));
  }

  const draft = await currentDraft({ pageId: page.id });
  const snapshot =
    draft && typeof draft.snapshot === "object" && draft.snapshot !== null
      ? (draft.snapshot as Record<string, unknown>)
      : null;
  const { blocks: rows, ...fields } = page;
  const shown = snapshot
    ? {
        ...fields,
        title: text(snapshot.title, page.title),
        slug: text(snapshot.slug, page.slug),
        seoTitle: text(snapshot.seoTitle, page.seoTitle ?? "") || null,
        seoDesc: text(snapshot.seoDesc, page.seoDesc ?? "") || null,
        // Drafts saved before these fields existed keep the rows' values.
        seoImageId:
          "seoImage" in snapshot
            ? text(snapshot.seoImage, "") || null
            : page.seoImageId,
        noindex:
          typeof snapshot.noindex === "boolean"
            ? snapshot.noindex
            : page.noindex,
        canonical:
          "canonical" in snapshot
            ? text(snapshot.canonical, "") || null
            : page.canonical,
        blocks: snapshotBlocks(snapshot),
      }
    : { ...fields, blocks: rows };

  return noStore(
    apiSuccess({
      ...(await withSeoImage(shown)),
      blocks: await resolvePageBlocks(shown.blocks, {
        siteId,
        roleSlugs: undefined,
        registry: blocks,
        collections,
        preview: true,
      }),
    }),
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The document (any status but archived) a draft preview at `slug` means:
 * the one whose slug that is, else the one whose newest draft renames it
 * to that (the editor previews the draft's address).
 */
async function findPreviewDocument(
  siteId: string,
  config: CollectionConfig,
  slug: string,
) {
  const live = {
    siteId,
    collection: config.slug,
    status: { not: "ARCHIVED" as const },
  };
  const document = await prisma.document.findFirst({
    where: { ...live, slug },
  });
  if (document || !config.slugField) return document;
  const drafts = await prisma.version.findMany({
    where: {
      kind: "DRAFT",
      snapshot: { path: [config.slugField], equals: slug },
      document: live,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { document: true },
  });
  for (const draft of drafts) {
    if (!draft.document) continue;
    const newest = await currentDraft({ documentId: draft.document.id });
    if (newest?.id === draft.id) return draft.document;
  }
  return null;
}

/**
 * A document in any status but archived, as its newest draft when it has
 * one (docs/BLOG_PLAN.md §4), populated like the public endpoint. Related
 * documents are the published ones, as there.
 */
export async function previewDocumentResponse(
  siteSlug: string,
  collectionSlug: string,
  slug: string,
  request: Request,
  {
    sites = siteRegistry,
    collections = collectionRegistry,
  }: {
    sites?: Record<string, SiteConfig>;
    collections?: Record<string, CollectionConfig>;
  } = {},
): Promise<Response> {
  const site = getSiteConfig(siteSlug, sites);
  if (!site || !authorized(request, previewSecret(site.slug))) {
    return noStore(
      apiError("UNAUTHORIZED", "A valid preview secret is required", 401),
    );
  }
  const config =
    site.collections.includes(collectionSlug) &&
    Object.hasOwn(collections, collectionSlug)
      ? collections[collectionSlug]
      : null;
  if (!config) {
    return noStore(
      apiError(
        "COLLECTION_NOT_FOUND",
        `Unknown collection: "${collectionSlug}"`,
        404,
      ),
    );
  }
  const parsed = parsePopulate(config, new URL(request.url).searchParams);
  if (!parsed.ok) return noStore(apiError(parsed.code, parsed.message, 400));

  const siteId = await findSiteId(site.slug);
  const document = siteId
    ? await findPreviewDocument(siteId, config, slug)
    : null;
  if (!document) {
    return noStore(apiError("NOT_FOUND", `${config.label} not found`, 404));
  }

  const draft = await currentDraft({ documentId: document.id });
  const shown = isObject(draft?.snapshot)
    ? {
        ...document,
        data: draft.snapshot as typeof document.data,
        slug:
          config.slugField &&
          typeof draft.snapshot[config.slugField] === "string"
            ? (draft.snapshot[config.slugField] as string)
            : document.slug,
      }
    : document;
  // Public read access, as the public endpoint gives a visitor.
  const [json] = await populateDocuments(
    undefined,
    config,
    [shown],
    parsed.populate,
    { collections },
  );
  return noStore(apiSuccess(json));
}
