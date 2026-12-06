// docs/BLOCK_LIBRARIES_PLAN.md §2: a site's name, domain and settings.
import { siteResponse } from "@/sites/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const { site } = await params;
  return siteResponse(site);
}
