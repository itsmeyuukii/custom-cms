import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasCollectionAccess } from "@/collections/access";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/fieldset";
import { requireSiteCollection } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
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
  // The site is bound here, never read from the form (MULTI_SITE_PLAN §3).
  const createThisDocument = createDocumentAction.bind(null, site.slug, slug);

  return (
    <div className="max-w-2xl">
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
      <ActionForm action={createThisDocument} className="mt-6">
        <FieldGroup>
          {config.fields.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              {...editor}
              slugFrom={
                field.name === config.slugField ? config.titleField : undefined
              }
            />
          ))}
        </FieldGroup>
        <Button type="submit" className="mt-6">
          Create
        </Button>
      </ActionForm>
    </div>
  );
}
