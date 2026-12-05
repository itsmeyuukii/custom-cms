// Legacy alias (docs/MULTI_SITE_PLAN.md §5): answers as LEGACY_API_SITE
// until phase 5 removes it. Use /api/v1/sites/[site]/pages/[slug].
import { pageResponse } from "@/sites/api";
import { LEGACY_API_SITE } from "@/sites/registry";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  return pageResponse(LEGACY_API_SITE, slug);
}
