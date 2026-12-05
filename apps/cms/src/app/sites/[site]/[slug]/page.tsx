import { notFound } from "next/navigation";
import { BlockRenderer } from "@/components/blocks/BlockRenderer";
import { findPublishedPage } from "@/sites/pages";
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

  if (!page) notFound();

  return <BlockRenderer blocks={page.blocks} />;
}
