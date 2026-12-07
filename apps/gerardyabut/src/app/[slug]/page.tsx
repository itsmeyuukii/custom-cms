import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { getPage } from "@/lib/cms";
import { PageBlocks } from "@/lib/blocks";

// Any other published CMS page (docs/BLOCK_LIBRARIES_PLAN.md §6).
// Rendered on first request, then cached like the fetch (60 seconds).
// In Draft Mode, the newest draft, uncached (docs/SITE_PREVIEW_PLAN.md).

export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { isEnabled: draft } = await draftMode();
  const page = await getPage(slug, { draft });
  return page ? { title: page.title } : {};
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
    notFound();
  }
  return <PageBlocks page={page} />;
}
