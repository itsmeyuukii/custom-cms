import type { ReactNode } from "react";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { Navbar } from "@/components/ui/navbar";
import { Sidebar, SidebarItem, SidebarSection } from "@/components/ui/sidebar";
import { SidebarLayout } from "@/components/ui/sidebar-layout";
import { collectionRegistry } from "@/collections/registry";
import { siteRegistry } from "@/sites/registry";
import { SiteNav, type SiteNavSite } from "./site-nav";

// Each site's name and collections, for the switcher (a client
// component, so plain data only).
const sites: SiteNavSite[] = Object.values(siteRegistry).map((site) => ({
  slug: site.slug,
  name: site.name,
  hasSettings: site.settings !== undefined,
  collections: site.collections.map((slug) => {
    const config = collectionRegistry[slug];
    return { slug, label: config.labelPlural ?? `${config.label}s` };
  }),
}));

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const [canManageRoles, canManageUsers, canManageSites, canEditSiteDetails] =
    await Promise.all(
      (
        [
          "roles:manage",
          "users:manage",
          "sites:manage",
          "sites:settings",
        ] as const
      ).map((key) => hasPermission(session?.user?.roleSlugs, key)),
    );

  return (
    <SidebarLayout
      navbar={<Navbar userName={session?.user?.name} />}
      sidebar={
        <Sidebar>
          <div className="px-3 text-lg font-semibold text-zinc-900">Admin</div>
          <SidebarSection>
            <SidebarItem href="/admin">Dashboard</SidebarItem>
          </SidebarSection>
          <SiteNav
            sites={sites}
            canManageSites={canManageSites}
            canEditSiteDetails={canEditSiteDetails}
          />
          <SidebarSection>
            <SidebarItem href="/admin/media">Media</SidebarItem>
            {canManageRoles && (
              <SidebarItem href="/admin/roles">Roles</SidebarItem>
            )}
            {canManageUsers && (
              <SidebarItem href="/admin/users">Users</SidebarItem>
            )}
          </SidebarSection>
        </Sidebar>
      }
    >
      {children}
    </SidebarLayout>
  );
}
