import { apiError, apiSuccess } from "@/lib/api-response";
import { findPublishedPage } from "@/sites/pages";
import { LEGACY_API_SITE } from "@/sites/registry";
import { findSiteId } from "@/sites/site";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  // The unscoped API answers as one site (docs/MULTI_SITE_PLAN.md §5).
  const siteId = await findSiteId(LEGACY_API_SITE);
  const page = siteId ? await findPublishedPage(siteId, slug) : null;

  if (!page) {
    return apiError("PAGE_NOT_FOUND", "Page not found", 404);
  }

  return apiSuccess(page);
}
