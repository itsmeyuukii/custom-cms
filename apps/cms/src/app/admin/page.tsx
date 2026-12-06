import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { hasCollectionAccess } from "@/collections/access";
import { collectionRegistry } from "@/collections/registry";
import { documentTitle } from "@/collections/title";
import { Link } from "@/components/ui/link";
import { siteHref } from "@/sites/nav";
import { siteRegistry } from "@/sites/registry";

// The dashboard (docs/ADMIN_UI_PLAN.md §2): per site, one card for its
// pages and one per collection, with a count, "Create new" when allowed
// and the last few items edited.

type Card = {
  label: string;
  href: string;
  createHref?: string;
  count: number;
  recent: { id: string; title: string; href: string }[];
};

const RECENT = 3;

async function siteCards(
  siteSlug: string,
  roleSlugs: string[] | undefined,
): Promise<Card[]> {
  const site = siteRegistry[siteSlug];
  const row = await prisma.site.findUnique({ where: { slug: site.slug } });
  const siteId = row?.id ?? "";

  const pagesCard = async (): Promise<Card> => {
    const [count, recent, canCreate] = await Promise.all([
      prisma.page.count({ where: { siteId } }),
      prisma.page.findMany({
        where: { siteId },
        orderBy: { updatedAt: "desc" },
        take: RECENT,
        select: { id: true, title: true },
      }),
      hasPermission(roleSlugs, "pages:create"),
    ]);
    return {
      label: "Pages",
      href: siteHref(site.slug, "pages"),
      createHref: canCreate ? siteHref(site.slug, "pages", "new") : undefined,
      count,
      recent: recent.map((page) => ({
        ...page,
        href: siteHref(site.slug, "pages", page.id),
      })),
    };
  };

  const collectionCard = async (slug: string): Promise<Card> => {
    const config = collectionRegistry[slug];
    const where = { siteId, collection: slug };
    const [count, recent, canCreate] = await Promise.all([
      prisma.document.count({ where }),
      prisma.document.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        take: RECENT,
        select: { id: true, slug: true, data: true },
      }),
      hasCollectionAccess(roleSlugs, config, "create"),
    ]);
    return {
      label: config.labelPlural ?? `${config.label}s`,
      href: siteHref(site.slug, "c", slug),
      createHref: canCreate ? siteHref(site.slug, "c", slug, "new") : undefined,
      count,
      recent: recent.map((doc) => ({
        id: doc.id,
        title: documentTitle(config, doc),
        href: siteHref(site.slug, "c", slug, doc.id),
      })),
    };
  };

  return Promise.all([pagesCard(), ...site.collections.map(collectionCard)]);
}

export default async function AdminDashboard() {
  const session = await auth();
  const roleSlugs = session?.user?.roleSlugs;
  const sites = await Promise.all(
    Object.values(siteRegistry).map(async (site) => ({
      site,
      cards: await siteCards(site.slug, roleSlugs),
    })),
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold text-fg">
        Welcome{session?.user?.name ? `, ${session.user.name}` : ""}
      </h1>
      <p className="mt-2 text-fg-soft">
        Roles: {roleSlugs?.length ? roleSlugs.join(", ") : "none"}
      </p>

      {sites.map(({ site, cards }) => (
        <section key={site.slug} className="mt-10">
          <h2 className="text-lg font-semibold text-fg">{site.name}</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <li
                key={card.href}
                className="flex flex-col rounded-xl border border-line bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={card.href}
                    className="font-medium text-fg hover:text-accent"
                  >
                    {card.label}
                  </Link>
                  <span className="text-sm text-fg-muted">{card.count}</span>
                </div>
                <ul className="mt-3 flex-1 space-y-1 text-sm">
                  {card.recent.map((item) => (
                    <li key={item.id} className="truncate">
                      <Link
                        href={item.href}
                        className="text-fg-soft hover:text-fg"
                      >
                        {item.title}
                      </Link>
                    </li>
                  ))}
                  {card.recent.length === 0 && (
                    <li className="text-fg-subtle">Nothing yet.</li>
                  )}
                </ul>
                {card.createHref && (
                  <Link
                    href={card.createHref}
                    aria-label={`Create new ${card.label}`}
                    className="mt-4 self-start text-sm font-medium text-accent hover:text-accent-hover"
                  >
                    + Create new
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
