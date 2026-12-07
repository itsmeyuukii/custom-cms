// docs/BLOG_PLAN.md §4: a document's newest draft (a post), for its site's
// server in Draft Mode. Needs the site's preview secret (401 otherwise).
// /preview/pages/<slug> is the page route beside this one.
import { previewDocumentResponse } from "@/sites/preview-api";

export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ site: string; collection: string; slug: string }> },
) {
  const { site, collection, slug } = await params;
  return previewDocumentResponse(site, collection, slug, request);
}
