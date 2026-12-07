// The admin's Preview route (docs/SITE_PREVIEW_PLAN.md §4). It checks the
// editor may edit what they preview, then sends them to the site with a
// fresh signed link. A page on a site without a domain or a secret falls
// back to the CMS's own render of its draft.

import { hasCollectionAccess } from "@/collections/access";
import { collectionRegistry } from "@/collections/registry";
import type { CollectionConfig } from "@/collections/types";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { currentDraft } from "@/lib/versions";
import type { SiteConfig } from "./define";
import { previewSecret } from "./preview-api";
import { pagePath, previewUrl } from "./preview-link";
import { getSiteConfig, siteRegistry } from "./registry";

export type PreviewRedirect =
  | { status: 307; location: string }
  | { status: 403 | 404; location?: undefined };

const notFound = { status: 404 } as const;
const forbidden = { status: 403 } as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function previewRedirect(
  siteSlug: string,
  params: URLSearchParams,
  roleSlugs: string[] | undefined,
  {
    sites = siteRegistry,
    collections = collectionRegistry,
  }: {
    sites?: Record<string, SiteConfig>;
    collections?: Record<string, CollectionConfig>;
  } = {},
): Promise<PreviewRedirect> {
  const site = getSiteConfig(siteSlug, sites);
  const row = site
    ? await prisma.site.findUnique({ where: { slug: site.slug } })
    : null;
  if (!site || !row) return notFound;
  const link = (path: string) =>
    previewUrl({
      site: site.slug,
      domain: row.domain,
      secret: previewSecret(site.slug),
      path,
    });

  const pageId = params.get("page");
  if (pageId) {
    if (!(await hasPermission(roleSlugs, "pages:edit"))) return forbidden;
    const page = await prisma.page.findFirst({
      where: { id: pageId, siteId: row.id },
    });
    if (!page) return notFound;
    const location =
      (await link(pagePath(page.slug))) ??
      `/sites/${site.slug}/${page.slug}?draft=1`;
    return { status: 307, location };
  }

  const collection = params.get("collection");
  const id = params.get("id");
  const pathOf = collection ? site.preview?.[collection] : undefined;
  if (
    !collection ||
    !id ||
    !pathOf ||
    !site.collections.includes(collection) ||
    !Object.hasOwn(collections, collection)
  ) {
    return notFound;
  }
  if (
    !(await hasCollectionAccess(roleSlugs, collections[collection], "update"))
  ) {
    return forbidden;
  }
  const document = await prisma.document.findFirst({
    where: { id, collection, siteId: row.id },
  });
  if (!document) return notFound;
  const draft = await currentDraft({ documentId: document.id });
  const data = isObject(draft?.snapshot)
    ? draft.snapshot
    : isObject(document.data)
      ? document.data
      : {};
  const location = await link(pathOf(data));
  return location ? { status: 307, location } : notFound;
}

/** Whether the site's frontend can show drafts: a domain and a secret. */
export async function sitePreviewReady(siteSlug: string): Promise<boolean> {
  if (!previewSecret(siteSlug)) return false;
  const row = await prisma.site.findUnique({
    where: { slug: siteSlug },
    select: { domain: true },
  });
  return !!row?.domain;
}
