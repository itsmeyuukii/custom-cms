import { auth } from "@/lib/auth";
import { TextLink } from "@/components/ui/text";
import { collectionRegistry } from "@/collections/registry";
import { siteHref } from "@/sites/nav";
import { siteRegistry } from "@/sites/registry";

export default async function AdminDashboard() {
  const session = await auth();

  return (
    <div>
      <h1 className="text-2xl font-semibold">
        Welcome{session?.user?.name ? `, ${session.user.name}` : ""}
      </h1>
      <p className="mt-2 text-zinc-600">
        Roles:{" "}
        {session?.user?.roleSlugs?.length
          ? session.user.roleSlugs.join(", ")
          : "none"}
      </p>

      {/* One card per site (docs/MULTI_SITE_PLAN.md §4). */}
      <h2 className="mt-8 font-semibold text-zinc-900">Sites</h2>
      <ul className="mt-2 grid gap-4 sm:grid-cols-2">
        {Object.values(siteRegistry).map((site) => (
          <li
            key={site.slug}
            className="rounded-lg border border-zinc-200 p-4 text-sm"
          >
            <TextLink
              href={siteHref(site.slug, "pages")}
              className="font-medium"
            >
              {site.name}
            </TextLink>
            <p className="mt-1 text-zinc-500">
              Pages
              {site.collections.map((slug) => {
                const config = collectionRegistry[slug];
                return `, ${config.labelPlural ?? `${config.label}s`}`;
              })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
