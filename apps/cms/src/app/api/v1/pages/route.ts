import { apiError, apiSuccess } from "@/lib/api-response";
import { parsePagination } from "@/lib/pagination";
import { listPublishedPages } from "@/sites/pages";
import { LEGACY_API_SITE } from "@/sites/registry";
import { findSiteId } from "@/sites/site";

export async function GET(request: Request) {
  const pagination = parsePagination(new URL(request.url).searchParams);
  if (!pagination.ok) {
    return apiError("INVALID_PAGINATION", pagination.message, 400);
  }
  const { page, pageSize } = pagination;

  // The unscoped API answers as one site until it's removed
  // (docs/MULTI_SITE_PLAN.md §5). No Site row: nothing written yet.
  const siteId = await findSiteId(LEGACY_API_SITE);
  const { pages, total } = siteId
    ? await listPublishedPages(siteId, { page, pageSize })
    : { pages: [], total: 0 };
  return apiSuccess(pages, { page, pageSize, total });
}
