import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { ListView } from "@/components/admin/ListView";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { requireSite } from "@/sites/admin";
import { listPages, parseAdminList } from "@/sites/admin-list";
import { siteHref } from "@/sites/nav";

export default async function AdminPagesList({
  params,
  searchParams,
}: PageProps<"/admin/sites/[site]/pages">) {
  const site = requireSite((await params).site);
  const query = parseAdminList(await searchParams);
  const baseHref = siteHref(site.slug, "pages");

  // A site has no row until something is saved on it.
  const [row, session] = await Promise.all([
    prisma.site.findUnique({ where: { slug: site.slug } }),
    auth(),
  ]);
  const [list, canCreate] = await Promise.all([
    row ? listPages(row.id, query) : { items: [], total: 0, pageCount: 1 },
    hasPermission(session?.user?.roleSlugs, "pages:create"),
  ]);

  return (
    <>
      <Breadcrumbs
        items={[{ label: site.name, href: baseHref }, { label: "Pages" }]}
      />
      <ListView
        title="Pages"
        baseHref={baseHref}
        query={query}
        list={{
          ...list,
          items: list.items.map((page) => ({
            ...page,
            href: siteHref(site.slug, "pages", page.id),
          })),
        }}
        createHref={canCreate ? siteHref(site.slug, "pages", "new") : undefined}
        createLabel="New Page"
        emptyLabel="No pages yet."
      />
    </>
  );
}
