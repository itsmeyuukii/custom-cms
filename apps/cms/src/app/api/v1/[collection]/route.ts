// Generic public API for Collections (docs/COLLECTIONS_PLAN.md §4 phase
// 7) — lists a collection's published Documents. Absorbs any hand-written
// per-collection route like the old /api/v1/posts once that collection
// is registered (see src/collections/registry.ts), since this route only
// wins over one when no static folder of the same name exists.

import { apiError, apiSuccess } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { collectionRegistry } from "@/collections/registry";
import { hasReadAccess } from "@/collections/access";
import { listDocuments, populateDocuments } from "@/collections/find";
import { parseListQuery } from "@/collections/query";
import { getSiteConfig, LEGACY_API_SITE } from "@/sites/registry";
import { findSiteId } from "@/sites/site";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ collection: string }> },
) {
  const { collection: slug } = await params;

  // The unscoped API answers as one site (docs/MULTI_SITE_PLAN.md §5): a
  // collection that isn't on it is unknown here.
  const config = getSiteConfig(LEGACY_API_SITE)!.collections.includes(slug)
    ? collectionRegistry[slug]
    : undefined;
  if (!config) {
    return apiError(
      "COLLECTION_NOT_FOUND",
      `Unknown collection: "${slug}"`,
      404,
    );
  }

  const session = await auth();
  if (!(await hasReadAccess(session?.user?.roleSlugs, config))) {
    return apiError(
      "FORBIDDEN",
      `You don't have access to read collection "${slug}"`,
      403,
    );
  }

  // docs/RELATIONSHIPS_PLAN.md §5: ?where[<field>]=<id> and
  // ?populate=<field>, top-level relationship fields (and upload fields
  // for populate, docs/UPLOAD_REFERENCES_PLAN.md §5).
  const parsed = parseListQuery(config, new URL(request.url).searchParams);
  if (!parsed.ok) return apiError(parsed.code, parsed.message, 400);
  const { page, pageSize, where, populate } = parsed.query;

  // No Site row: nothing has been written to the site yet.
  const siteId = await findSiteId(LEGACY_API_SITE);
  const { documents, total } = siteId
    ? await listDocuments(config, { siteId, page, pageSize, where })
    : { documents: [], total: 0 };

  return apiSuccess(
    await populateDocuments(
      session?.user?.roleSlugs,
      config,
      documents,
      populate,
    ),
    { page, pageSize, total },
  );
}
