// docs/SEO_PLAN.md §5: where an old path of the site lives now,
// ?path=/old -> { to }. Paths only, so never a redirect off the site.
import { redirectResponse } from "@/sites/redirects";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const { site } = await params;
  return redirectResponse(site, request);
}
