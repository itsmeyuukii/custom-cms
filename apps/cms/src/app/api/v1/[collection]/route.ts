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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ collection: string }> },
) {
  const { collection: slug } = await params;

  const config = collectionRegistry[slug];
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

  const { documents, total } = await listDocuments(config, {
    page,
    pageSize,
    where,
  });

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
