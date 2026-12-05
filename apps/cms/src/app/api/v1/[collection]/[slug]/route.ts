// Legacy alias (docs/MULTI_SITE_PLAN.md §5): answers as LEGACY_API_SITE
// until phase 5 removes it. Use /api/v1/sites/[site]/[collection]/[slug].
import { documentResponse } from "@/sites/api";
import { LEGACY_API_SITE } from "@/sites/registry";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ collection: string; slug: string }> },
) {
  const { collection, slug } = await params;
  return documentResponse(LEGACY_API_SITE, collection, slug, request);
}
