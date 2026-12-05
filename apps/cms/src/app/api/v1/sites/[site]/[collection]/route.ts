// docs/MULTI_SITE_PLAN.md §5: a site's published documents in one of its
// collections (?page ?pageSize ?where ?populate).
import { documentsListResponse } from "@/sites/api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ site: string; collection: string }> },
) {
  const { site, collection } = await params;
  return documentsListResponse(site, collection, request);
}
