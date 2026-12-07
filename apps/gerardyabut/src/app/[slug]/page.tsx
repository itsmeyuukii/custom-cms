import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { getPage, getRedirect, getSite } from "@/lib/cms";
import { PageBlocks } from "@/lib/blocks";
import { pageMetadata, toSeoSite } from "@/lib/seo";

// Any other published CMS page (docs/BLOCK_LIBRARIES_PLAN.md §6).
// Rendered on first request, then cached like the fetch (60 seconds).
// In Draft Mode, the newest draft, uncached (docs/SITE_PREVIEW_PLAN.md).

// Its SEO fields, with the site's defaults (docs/SEO_PLAN.md §3).
export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { isEnabled: draft } = await draftMode();
  const [page, site] = await Promise.all([getPage(slug, { draft }), getSite()]);
  return page ? pageMetadata(page, toSeoSite(site), `/${slug}`, { draft }) : {};
}

export default async function CmsPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  if (slug === "home") {
    // One address per page: the home page lives at /.
    permanentRedirect("/");
  }
  const { isEnabled: draft } = await draftMode();
  const page = await getPage(slug, { draft });
  if (!page) {
    // An old address of a page that moved (docs/SEO_PLAN.md §5).
    const to = await getRedirect(`/${slug}`);
    if (to) permanentRedirect(to);
    notFound();
  }
  return <PageBlocks page={page} />;
}
