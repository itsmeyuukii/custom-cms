import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPage } from "@/lib/cms";
import { PageBlocks } from "@/lib/blocks";

// Any other published CMS page (docs/BLOCK_LIBRARIES_PLAN.md §6).
// Rendered on first request, then cached like the fetch (60 seconds).

export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage(slug);
  return page ? { title: page.title } : {};
}

export default async function CmsPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  if (slug === "home") {
    // One address per page: the home page lives at /.
    permanentRedirect("/");
  }
  const page = await getPage(slug);
  if (!page) {
    notFound();
  }
  return <PageBlocks page={page} />;
}
