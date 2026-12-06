"use client";

// The sidebar's site switcher and the current site's sections
// (docs/MULTI_SITE_PLAN.md §4). The site comes from the URL, so two
// tabs can be on different sites and nothing else can change it.

import { useParams, usePathname } from "next/navigation";
import { Dropdown, DropdownItem } from "@/components/ui/dropdown";
import { Link } from "@/components/ui/link";
import { SidebarItem, SidebarSection } from "@/components/ui/sidebar";
import { siteHref, switchSiteHref } from "@/sites/nav";

export type SiteNavSite = {
  slug: string;
  name: string;
  /** Declares settings fields, so sites:settings can open its Settings. */
  hasSettings: boolean;
  collections: { slug: string; label: string }[];
};

export function SiteNav({
  sites,
  canManageSites,
  canEditSiteDetails,
}: {
  sites: SiteNavSite[];
  canManageSites: boolean;
  canEditSiteDetails: boolean;
}) {
  const { site: slug } = useParams<{ site?: string }>();
  const pathname = usePathname();
  const current = sites.find((site) => site.slug === slug);

  if (!current) {
    return (
      <SidebarSection>
        <div className="px-3 pt-2 text-xs font-medium text-fg-muted">Sites</div>
        {sites.map((site) => (
          <SidebarItem key={site.slug} href={siteHref(site.slug, "pages")}>
            {site.name}
          </SidebarItem>
        ))}
      </SidebarSection>
    );
  }

  return (
    <SidebarSection>
      <Dropdown
        anchor="bottom start"
        button={
          <span className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-fg hover:bg-elevation-1">
            {current.name}
            <span aria-hidden="true" className="text-fg-subtle">
              ▾
            </span>
          </span>
        }
      >
        {sites.map((site) => (
          <DropdownItem key={site.slug}>
            <Link
              href={switchSiteHref(pathname, {
                ...site,
                collections: site.collections.map((c) => c.slug),
              })}
              aria-current={site.slug === current.slug ? "true" : undefined}
              className="block px-3 py-1.5 text-sm text-fg-soft data-focus:bg-elevation-1"
            >
              {site.name}
            </Link>
          </DropdownItem>
        ))}
      </Dropdown>
      <SidebarItem href={siteHref(current.slug, "pages")}>Pages</SidebarItem>
      {current.collections.map((collection) => (
        <SidebarItem
          key={collection.slug}
          href={siteHref(current.slug, "c", collection.slug)}
        >
          {collection.label}
        </SidebarItem>
      ))}
      {(canManageSites || (canEditSiteDetails && current.hasSettings)) && (
        <SidebarItem href={siteHref(current.slug, "settings")}>
          Settings
        </SidebarItem>
      )}
    </SidebarSection>
  );
}
