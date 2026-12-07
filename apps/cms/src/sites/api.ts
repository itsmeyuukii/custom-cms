// The public API's handlers, for one site (docs/MULTI_SITE_PLAN.md §5).
// `/api/v1/sites/[site]/...` passes the site from the path.
// Published content only, always: that's what lets these skip an auth
// check (collections with restricted read access still check it).

import { hasReadAccess } from "@/collections/access";
import { listDocuments, populateDocuments } from "@/collections/find";
import { parseListQuery, parsePopulate } from "@/collections/query";
import { collectionRegistry } from "@/collections/registry";
import type { CollectionConfig } from "@/collections/types";
import type { BlockConfig } from "@/components/blocks/define";
import { apiError, apiSuccess } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import type { SiteConfig } from "./define";
import { withDefaultImage, withSeoImage } from "./page-seo";
import { findPublishedPage, listPublishedPages } from "./pages";
import { resolvePageBlocks } from "./resolve";
import { getSiteConfig, siteRegistry } from "./registry";
import { readSiteSettings } from "./settings";
import { findSiteId } from "./site";

type Registries = {
  sites?: Record<string, SiteConfig>;
  collections?: Record<string, CollectionConfig>;
  blocks?: Readonly<Record<string, BlockConfig>>;
};

/** The site, its row's id (null before its first write), or a 404. */
async function resolveSite(slug: string, sites: Record<string, SiteConfig>) {
  const site = getSiteConfig(slug, sites);
  if (!site) {
    return {
      error: apiError("SITE_NOT_FOUND", `Unknown site: "${slug}"`, 404),
    };
  }
  return { site, siteId: await findSiteId(site.slug) };
}

/**
 * The collection's config, or the 404 an unknown collection gets: a
 * collection the site doesn't have answers the same, so the API doesn't
 * reveal another site's setup.
 */
async function resolveCollection(
  site: SiteConfig,
  slug: string,
  collections: Record<string, CollectionConfig>,
) {
  const config =
    site.collections.includes(slug) && Object.hasOwn(collections, slug)
      ? collections[slug]
      : null;
  if (!config) {
    return {
      error: apiError(
        "COLLECTION_NOT_FOUND",
        `Unknown collection: "${slug}"`,
        404,
      ),
    };
  }
  const session = await auth();
  const roleSlugs = session?.user?.roleSlugs;
  if (!(await hasReadAccess(roleSlugs, config))) {
    return {
      error: apiError(
        "FORBIDDEN",
        `You don't have access to read collection "${slug}"`,
        403,
      ),
    };
  }
  return { config, roleSlugs };
}

export async function pagesListResponse(
  siteSlug: string,
  request: Request,
  { sites = siteRegistry }: Registries = {},
) {
  const resolved = await resolveSite(siteSlug, sites);
  if (resolved.error) return resolved.error;

  const pagination = parsePagination(new URL(request.url).searchParams);
  if (!pagination.ok) {
    return apiError("INVALID_PAGINATION", pagination.message, 400);
  }
  const { page, pageSize } = pagination;

  const { pages, total } = resolved.siteId
    ? await listPublishedPages(resolved.siteId, { page, pageSize })
    : { pages: [], total: 0 };
  return apiSuccess(pages, { page, pageSize, total });
}

/**
 * One published page, its blocks' references resolved
 * (docs/BLOCK_LIBRARIES_PLAN.md §5): a frontend renders it from this
 * response alone.
 */
export async function pageResponse(
  siteSlug: string,
  slug: string,
  { sites = siteRegistry, collections, blocks }: Registries = {},
) {
  const resolved = await resolveSite(siteSlug, sites);
  if (resolved.error) return resolved.error;

  const siteId = resolved.siteId;
  const page = siteId ? await findPublishedPage(siteId, slug) : null;
  if (!siteId || !page) {
    return apiError("PAGE_NOT_FOUND", "Page not found", 404);
  }
  const session = await auth();
  return apiSuccess({
    ...(await withSeoImage(page)),
    blocks: await resolvePageBlocks(page.blocks, {
      siteId,
      roleSlugs: session?.user?.roleSlugs,
      registry: blocks,
      collections,
    }),
  });
}

export async function documentsListResponse(
  siteSlug: string,
  collectionSlug: string,
  request: Request,
  { sites = siteRegistry, collections = collectionRegistry }: Registries = {},
) {
  const resolved = await resolveSite(siteSlug, sites);
  if (resolved.error) return resolved.error;
  const collection = await resolveCollection(
    resolved.site,
    collectionSlug,
    collections,
  );
  if (collection.error) return collection.error;
  const { config, roleSlugs } = collection;

  // docs/RELATIONSHIPS_PLAN.md §5: ?where[<field>]=<id> and
  // ?populate=<field>, top-level relationship fields (and upload fields
  // for populate, docs/UPLOAD_REFERENCES_PLAN.md §5), and ?sort=
  // (docs/BLOG_PLAN.md §1).
  const parsed = parseListQuery(config, new URL(request.url).searchParams);
  if (!parsed.ok) return apiError(parsed.code, parsed.message, 400);
  const { page, pageSize, where, populate, sort } = parsed.query;

  const { documents, total } = resolved.siteId
    ? await listDocuments(config, {
        siteId: resolved.siteId,
        page,
        pageSize,
        where,
        sort,
      })
    : { documents: [], total: 0 };

  return apiSuccess(
    await populateDocuments(roleSlugs, config, documents, populate, {
      collections,
    }),
    { page, pageSize, total },
  );
}

export async function documentResponse(
  siteSlug: string,
  collectionSlug: string,
  slug: string,
  request: Request,
  { sites = siteRegistry, collections = collectionRegistry }: Registries = {},
) {
  const resolved = await resolveSite(siteSlug, sites);
  if (resolved.error) return resolved.error;
  const collection = await resolveCollection(
    resolved.site,
    collectionSlug,
    collections,
  );
  if (collection.error) return collection.error;
  const { config, roleSlugs } = collection;

  const parsed = parsePopulate(config, new URL(request.url).searchParams);
  if (!parsed.ok) return apiError(parsed.code, parsed.message, 400);

  const document = resolved.siteId
    ? await prisma.document.findFirst({
        where: {
          siteId: resolved.siteId,
          collection: config.slug,
          slug,
          status: "PUBLISHED",
        },
      })
    : null;
  if (!document) {
    return apiError("NOT_FOUND", `${config.label} not found`, 404);
  }

  const [json] = await populateDocuments(
    roleSlugs,
    config,
    [document],
    parsed.populate,
    { collections },
  );
  return apiSuccess(json);
}

/**
 * The site's own details (docs/BLOCK_LIBRARIES_PLAN.md §2): name, domain
 * and settings, null until something is saved. Public, like every read:
 * settings are declared as public in the site config.
 */
export async function siteResponse(
  siteSlug: string,
  { sites = siteRegistry }: Registries = {},
) {
  const site = getSiteConfig(siteSlug, sites);
  if (!site) {
    return apiError("SITE_NOT_FOUND", `Unknown site: "${siteSlug}"`, 404);
  }
  const row = await prisma.site.findUnique({
    where: { slug: site.slug },
    select: { domain: true },
  });
  return apiSuccess({
    slug: site.slug,
    name: site.name,
    domain: row?.domain ?? null,
    settings: await withDefaultImage(await readSiteSettings(site.slug)),
  });
}
