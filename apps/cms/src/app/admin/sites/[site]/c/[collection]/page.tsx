import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasCollectionAccess } from "@/collections/access";
import { ListView } from "@/components/admin/ListView";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { requireSiteCollection } from "@/sites/admin";
import { listDocuments, parseAdminList } from "@/sites/admin-list";
import { siteHref } from "@/sites/nav";

export default async function CollectionList({
  params,
  searchParams,
}: PageProps<"/admin/sites/[site]/c/[collection]">) {
  const { site: siteSlug, collection: slug } = await params;
  const { site, config } = requireSiteCollection(siteSlug, slug);
  const query = parseAdminList(await searchParams);
  const labelPlural = config.labelPlural ?? `${config.label}s`;
  const baseHref = siteHref(site.slug, "c", slug);

  // A site has no row until something is saved on it.
  const [row, session] = await Promise.all([
    prisma.site.findUnique({ where: { slug: site.slug } }),
    auth(),
  ]);
  const [list, canCreate] = await Promise.all([
    row
      ? listDocuments(row.id, config, query)
      : { items: [], total: 0, pageCount: 1 },
    hasCollectionAccess(session?.user?.roleSlugs, config, "create"),
  ]);

  return (
    <>
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          { label: labelPlural },
        ]}
      />
      <ListView
        title={labelPlural}
        baseHref={baseHref}
        query={query}
        list={{
          ...list,
          items: list.items.map((document) => ({
            ...document,
            href: siteHref(site.slug, "c", slug, document.id),
          })),
        }}
        createHref={
          canCreate ? siteHref(site.slug, "c", slug, "new") : undefined
        }
        createLabel={`New ${config.label}`}
        emptyLabel={`No ${labelPlural.toLowerCase()} yet.`}
      />
    </>
  );
}
