// Legacy alias (docs/MULTI_SITE_PLAN.md §5): answers as LEGACY_API_SITE
// until phase 5 removes it. Use /api/v1/sites/[site]/pages.
import { pagesListResponse } from "@/sites/api";
import { LEGACY_API_SITE } from "@/sites/registry";

export async function GET(request: Request) {
  return pagesListResponse(LEGACY_API_SITE, request);
}
