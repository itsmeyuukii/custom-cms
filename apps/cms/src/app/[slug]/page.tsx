import { notFound } from "next/navigation";
import { BlockRenderer } from "@/components/blocks/BlockRenderer";
import { findPublishedPage } from "@/sites/pages";
import { LEGACY_API_SITE } from "@/sites/registry";
import { findSiteId } from "@/sites/site";

export default async function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // One site until this moves to /sites/[site]/[slug]
  // (docs/MULTI_SITE_PLAN.md §4, phase 3).
  const siteId = await findSiteId(LEGACY_API_SITE);
  const page = siteId ? await findPublishedPage(siteId, slug) : null;

  if (!page) notFound();

  return <BlockRenderer blocks={page.blocks} />;
}
