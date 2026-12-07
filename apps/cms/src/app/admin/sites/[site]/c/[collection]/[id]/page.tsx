import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireSiteCollection } from "@/sites/admin";
import { hasCollectionAccess } from "@/collections/access";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { documentData } from "@/collections/serialize";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldGroup } from "@/components/ui/fieldset";
import { Text } from "@/components/ui/text";
import {
  updateDocumentAction,
  deleteDocumentAction,
  setDocumentStatusAction,
} from "../actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { siteHref } from "@/sites/nav";
import { documentTitle } from "@/collections/title";

const statusColors = {
  DRAFT: "yellow",
  PUBLISHED: "green",
  ARCHIVED: "zinc",
} as const;

export default async function EditDocument({
  params,
}: {
  params: Promise<{ site: string; collection: string; id: string }>;
}) {
  const { site: siteSlug, collection: slug, id } = await params;
  const { site, config } = requireSiteCollection(siteSlug, slug);

  const [document, session] = await Promise.all([
    // A document opened under another site's URL isn't found here.
    prisma.document.findFirst({
      where: { id, collection: slug, site: { slug: site.slug } },
    }),
    auth(),
  ]);
  if (!document) notFound();

  const [canUpdate, canDelete] = await Promise.all([
    hasCollectionAccess(session?.user?.roleSlugs, config, "update"),
    hasCollectionAccess(session?.user?.roleSlugs, config, "delete"),
  ]);

  const data: Record<string, unknown> = documentData(config, document);
  const editor = await loadEditor(
    config.fields,
    document.siteId,
    data,
    session?.user?.roleSlugs,
  );
  const updateThisDocument = updateDocumentAction.bind(
    null,
    site.slug,
    slug,
    id,
  );
  const deleteThisDocument = deleteDocumentAction.bind(
    null,
    site.slug,
    slug,
    id,
  );

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          {
            label: config.labelPlural ?? `${config.label}s`,
            href: siteHref(site.slug, "c", slug),
          },
          { label: documentTitle(config, document) },
        ]}
      />
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fg">
            {document.slug ?? document.id}
          </h1>
          <Text>
            {config.label}{" "}
            <Badge className="ml-1" color={statusColors[document.status]}>
              {document.status}
            </Badge>
          </Text>
        </div>
        {canDelete && (
          <ActionForm
            action={deleteThisDocument}
            className="max-w-xs text-right"
          >
            <Button type="submit" variant="danger">
              Delete
            </Button>
          </ActionForm>
        )}
      </div>

      {canUpdate && (
        <div className="mt-4 flex gap-2">
          {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((status) => (
            <form
              key={status}
              action={setDocumentStatusAction.bind(
                null,
                site.slug,
                slug,
                id,
                status,
              )}
            >
              <Button
                type="submit"
                variant="secondary"
                disabled={document.status === status}
              >
                Set {status}
              </Button>
            </form>
          ))}
        </div>
      )}

      <ActionForm action={updateThisDocument} className="mt-6">
        <FieldGroup>
          {config.fields.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              defaultValue={data[field.name]}
              {...editor}
              slugFrom={
                field.name === config.slugField ? config.titleField : undefined
              }
              disabled={!canUpdate}
            />
          ))}
        </FieldGroup>
        {canUpdate && (
          <Button type="submit" className="mt-6">
            Save
          </Button>
        )}
      </ActionForm>
    </div>
  );
}
