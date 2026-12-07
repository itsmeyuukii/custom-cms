import { notFound } from "next/navigation";
import { BlockRenderer } from "@/components/blocks/BlockRenderer";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { currentDraft } from "@/lib/versions";
import { findPublishedPage } from "@/sites/pages";
import { snapshotBlocks } from "@/sites/preview";
import { resolvePageBlocks } from "@/sites/resolve";
import { getSiteConfig } from "@/sites/registry";
import { findSiteId } from "@/sites/site";

// The CMS's own render of a published page (docs/MULTI_SITE_PLAN.md §5),
// a raw preview: each site's real frontend renders from the API.
// `?draft=1` renders the page's newest draft instead, for signed-in
// users who can edit pages (docs/ADMIN_UI_PLAN.md §6).
export default async function CmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ site: string; slug: string }>;
  searchParams: Promise<{ draft?: string | string[] }>;
}) {
  const [{ site: siteSlug, slug }, { draft }] = await Promise.all([
    params,
    searchParams,
  ]);

  const site = getSiteConfig(siteSlug);
  const siteId = site ? await findSiteId(site.slug) : null;
  if (!siteId) notFound();

  const session = await auth();
  const roleSlugs = session?.user?.roleSlugs;

  if (draft === "1" && (await hasPermission(roleSlugs, "pages:edit"))) {
    const page = await prisma.page.findUnique({
      where: { siteId_slug: { siteId, slug } },
      include: {
        blocks: {
          where: { hidden: false },
          orderBy: { order: "asc" },
          include: { component: true },
        },
      },
    });
    if (!page) notFound();
    const version = await currentDraft({ pageId: page.id });
    const blocks = await resolvePageBlocks(
      version ? snapshotBlocks(version.snapshot) : page.blocks,
      { siteId, roleSlugs },
    );
    return (
      <>
        <p
          role="status"
          className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900"
        >
          Draft preview: visitors don&apos;t see these changes until
          they&apos;re published.
        </p>
        <BlockRenderer blocks={blocks} />
      </>
    );
  }

  const page = await findPublishedPage(siteId, slug);
  if (!page) notFound();

  // Resolved like the API's (docs/BLOCK_LIBRARIES_PLAN.md §5), so a block
  // renders the same data here as on its site's frontend.
  const blocks = await resolvePageBlocks(page.blocks, {
    siteId,
    roleSlugs,
  });
  return <BlockRenderer blocks={blocks} />;
}
