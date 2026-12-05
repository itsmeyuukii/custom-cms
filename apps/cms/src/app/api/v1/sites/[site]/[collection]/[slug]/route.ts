// docs/MULTI_SITE_PLAN.md §5: one of a site's published documents.
import { documentResponse } from "@/sites/api";

export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ site: string; collection: string; slug: string }> },
) {
  const { site, collection, slug } = await params;
  return documentResponse(site, collection, slug, request);
}
