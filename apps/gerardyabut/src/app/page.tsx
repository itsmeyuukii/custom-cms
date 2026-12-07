import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { getPage, getSite } from "@/lib/cms";
import { PageBlocks } from "@/lib/blocks";
import { pageMetadata, toSeoSite } from "@/lib/seo";

// The home page is the CMS page with slug "home"
// (docs/BLOCK_LIBRARIES_PLAN.md §6).

// Its SEO fields, with the site's defaults (docs/SEO_PLAN.md §3).
export async function generateMetadata(): Promise<Metadata> {
  const { isEnabled: draft } = await draftMode();
  const [page, site] = await Promise.all([
    getPage("home", { draft }),
    getSite(),
  ]);
  return page
    ? pageMetadata(page, toSeoSite(site), "/", { home: true, draft })
    : {};
}

export default async function Home() {
  const { isEnabled: draft } = await draftMode();
  const page = await getPage("home", { draft });
  if (!page) {
    notFound();
  }
  return <PageBlocks page={page} />;
}
