import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { Navbar } from "@/components/ui/navbar";
import { Sidebar, SidebarItem, SidebarSection } from "@/components/ui/sidebar";
import { SidebarGroup } from "@/components/ui/sidebar-group";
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
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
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
      navbar={<Navbar userName={session?.user?.name} theme={theme} />}
      sidebar={
        <Sidebar>
          <div className="px-3 text-lg font-semibold text-fg">Admin</div>
          <SidebarSection>
            <SidebarItem href="/admin">Dashboard</SidebarItem>
          </SidebarSection>
          <SiteNav
            sites={sites}
            canManageSites={canManageSites}
            canEditSiteDetails={canEditSiteDetails}
          />
          {/* Grouped like Payload's sidebar (docs/ADMIN_UI_PLAN.md §2). */}
          <SidebarGroup title="Library">
            <SidebarItem href="/admin/media">Media</SidebarItem>
          </SidebarGroup>
          {(canManageRoles || canManageUsers) && (
            <SidebarGroup title="Admin">
              {canManageUsers && (
                <SidebarItem href="/admin/users">Users</SidebarItem>
              )}
              {canManageRoles && (
                <SidebarItem href="/admin/roles">Roles</SidebarItem>
              )}
            </SidebarGroup>
          )}
        </Sidebar>
      }
    >
      {children}
    </SidebarLayout>
  );
}
