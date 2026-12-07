import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasCollectionAccess } from "@/collections/access";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { seoTabHeaders } from "@/components/admin/seo-tab";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { FieldLayout } from "@/components/admin/EditView";
import { requireSiteCollection } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { documentPathPrefix } from "@/sites/preview-link";
import { findSiteId } from "@/sites/site";
import { createDocumentAction } from "../actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export default async function NewDocument({
  params,
}: {
  params: Promise<{ site: string; collection: string }>;
}) {
  const { site: siteSlug, collection: slug } = await params;
  const { site, config } = requireSiteCollection(siteSlug, slug);

  const session = await auth();
  const canCreate = await hasCollectionAccess(
    session?.user?.roleSlugs,
    config,
    "create",
  );
  if (!canCreate) redirect(siteHref(site.slug, "c", slug));

  // Targets on this site only; none before its first write.
  const siteId = await findSiteId(site.slug);
  const editor = await loadEditor(
    config.fields,
    siteId,
    {},
    session?.user?.roleSlugs,
  );
  // Until posts have pages on the site, their address is a guess.
  const tabHeaders = await seoTabHeaders(site, config.fields, {
    titleField: config.titleField,
    slugField: config.slugField,
    pathPrefix: documentPathPrefix(site, slug, config.slugField),
  });
  // The site is bound here, never read from the form (MULTI_SITE_PLAN §3).
  const createThisDocument = createDocumentAction.bind(null, site.slug, slug);

  return (
    <div className="max-w-6xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          {
            label: config.labelPlural ?? `${config.label}s`,
            href: siteHref(site.slug, "c", slug),
          },
          { label: `New ${config.label}` },
        ]}
      />
      <h1 className="text-2xl font-semibold text-fg">New {config.label}</h1>
      <ActionForm action={createThisDocument}>
        <FieldLayout
          fields={config.fields}
          tabHeaders={tabHeaders}
          render={(field) => (
            <FieldInput
              field={field}
              {...editor}
              slugFrom={
                field.name === config.slugField ? config.titleField : undefined
              }
            />
          )}
        />
        <Button type="submit" className="mt-6">
          Create
        </Button>
      </ActionForm>
    </div>
  );
}
