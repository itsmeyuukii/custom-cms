import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { loadEditor } from "@/fields/editor/load";
import { FieldInput } from "@/fields/FieldInput";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import {
  Description,
  Field,
  FieldGroup,
  Label,
} from "@/components/ui/fieldset";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { requireSite } from "@/sites/admin";
import { settingsFields, siteSeoFields } from "@/sites/settings";
import { siteHref } from "@/sites/nav";
import { updateSiteDomain, updateSiteSettings } from "./actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

// A site's settings page: its domain, used for "View live" links
// (docs/MULTI_SITE_PLAN.md §4, sites:manage), and the site-wide details
// its frontend shows (docs/BLOCK_LIBRARIES_PLAN.md §2, sites:settings),
// with the SEO defaults every site has (docs/SEO_PLAN.md §2).
export default async function SiteSettings({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const site = requireSite((await params).site);
  const session = await auth();
  const [canManage, canEditDetails] = await Promise.all([
    hasPermission(session?.user?.roleSlugs, "sites:manage"),
    hasPermission(session?.user?.roleSlugs, "sites:settings"),
  ]);
  const showDetails = canEditDetails;
  if (!canManage && !showDetails) {
    redirect(siteHref(site.slug, "pages"));
  }

  const row = await prisma.site.findUnique({
    where: { slug: site.slug },
    select: { id: true, domain: true, settings: true },
  });
  const details =
    row?.settings && typeof row.settings === "object"
      ? (row.settings as Record<string, unknown>)
      : {};
  const editor = showDetails
    ? await loadEditor(
        settingsFields(site),
        row?.id ?? null,
        details,
        session?.user?.roleSlugs,
      )
    : null;

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          { label: "Settings" },
        ]}
      />
      <h1 className="text-2xl font-semibold text-fg">{site.name} settings</h1>

      {canManage && (
        <ActionForm
          action={updateSiteDomain.bind(null, site.slug)}
          successMessage="Saved."
          className="mt-6 max-w-md"
        >
          <FieldGroup>
            <Field>
              <Label htmlFor="domain">Domain</Label>
              <Description>
                Where this site&apos;s frontend is deployed, e.g.
                https://example.dev. Used for &quot;View live&quot; links. Leave
                empty to clear.
              </Description>
              <Input
                id="domain"
                name="domain"
                defaultValue={row?.domain ?? ""}
                placeholder="https://example.dev"
              />
            </Field>
          </FieldGroup>
          <Button type="submit" className="mt-6">
            Save
          </Button>
        </ActionForm>
      )}

      {showDetails && (
        <section className="mt-10">
          <h2 className="font-semibold text-fg">Site details</h2>
          <Text>
            Shown on every page of the site (nav, footer), and public through
            the API.
          </Text>
          <ActionForm
            action={updateSiteSettings.bind(null, site.slug)}
            successMessage="Saved."
            className="mt-4"
          >
            {site.settings && (
              <FieldGroup>
                {site.settings.map((field) => (
                  <FieldInput
                    key={field.name}
                    field={field}
                    defaultValue={details[field.name]}
                    {...editor}
                  />
                ))}
              </FieldGroup>
            )}
            <h3 className="mt-8 text-sm font-semibold text-fg">
              Search and sharing
            </h3>
            <Text>
              Defaults for pages that don&apos;t set their own on their SEO tab.
            </Text>
            <FieldGroup className="mt-4">
              {siteSeoFields.map((field) => (
                <FieldInput
                  key={field.name}
                  field={field}
                  defaultValue={details[field.name]}
                  {...editor}
                />
              ))}
            </FieldGroup>
            <Button type="submit" className="mt-6">
              Save details
            </Button>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
