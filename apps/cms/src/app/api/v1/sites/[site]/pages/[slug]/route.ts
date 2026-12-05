// docs/MULTI_SITE_PLAN.md §5: one of a site's published pages.
import { pageResponse } from "@/sites/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string; slug: string }> },
) {
  const { site, slug } = await params;
  return pageResponse(site, slug);
}
