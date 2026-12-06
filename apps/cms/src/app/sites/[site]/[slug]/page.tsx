import { notFound } from "next/navigation";
import { BlockRenderer } from "@/components/blocks/BlockRenderer";
import { auth } from "@/lib/auth";
import { findPublishedPage } from "@/sites/pages";
import { resolvePageBlocks } from "@/sites/resolve";
import { getSiteConfig } from "@/sites/registry";
import { findSiteId } from "@/sites/site";

// The CMS's own render of a published page (docs/MULTI_SITE_PLAN.md §5),
// a raw preview: each site's real frontend renders from the API.
export default async function CmsPage({
  params,
}: {
  params: Promise<{ site: string; slug: string }>;
}) {
  const { site: siteSlug, slug } = await params;

  const site = getSiteConfig(siteSlug);
  const siteId = site ? await findSiteId(site.slug) : null;
  const page = siteId ? await findPublishedPage(siteId, slug) : null;

  if (!siteId || !page) notFound();

  // Resolved like the API's (docs/BLOCK_LIBRARIES_PLAN.md §5), so a block
  // renders the same data here as on its site's frontend.
  const session = await auth();
  const blocks = await resolvePageBlocks(page.blocks, {
    siteId,
    roleSlugs: session?.user?.roleSlugs,
  });
  return <BlockRenderer blocks={blocks} />;
}
