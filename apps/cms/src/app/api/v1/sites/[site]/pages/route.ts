// docs/MULTI_SITE_PLAN.md §5: a site's published pages.
import { pagesListResponse } from "@/sites/api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const { site } = await params;
  return pagesListResponse(site, request);
}
