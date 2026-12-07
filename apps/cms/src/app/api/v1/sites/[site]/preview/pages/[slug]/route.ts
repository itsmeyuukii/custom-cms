// docs/SITE_PREVIEW_PLAN.md §2: a page's newest draft, for its site's
// server in Draft Mode. Needs the site's preview secret (401 otherwise).
import { previewPageResponse } from "@/sites/preview-api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ site: string; slug: string }> },
) {
  const { site, slug } = await params;
  return previewPageResponse(site, slug, request);
}
