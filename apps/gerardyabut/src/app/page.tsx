import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/cms";
import { PageBlocks } from "@/lib/blocks";

// The home page is the CMS page with slug "home"
// (docs/BLOCK_LIBRARIES_PLAN.md §6).
export default async function Home() {
  const { isEnabled: draft } = await draftMode();
  const page = await getPage("home", { draft });
  if (!page) {
    notFound();
  }
  return <PageBlocks page={page} />;
}
