import type { ContentStatus } from "@prisma/client";
import { notFound } from "next/navigation";
import {
  EditHeader,
  FieldLayout,
  StatusActions,
} from "@/components/admin/EditView";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireSiteCollection } from "@/sites/admin";
import { hasCollectionAccess } from "@/collections/access";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { documentData } from "@/collections/serialize";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import {
  updateDocumentAction,
  deleteDocumentAction,
  setDocumentStatusAction,
} from "../actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { siteHref } from "@/sites/nav";
import { documentTitle } from "@/collections/title";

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

  const formId = `document-${document.id}`;
  const title = documentTitle(config, document);

  return (
    <div className="max-w-6xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          {
            label: config.labelPlural ?? `${config.label}s`,
            href: siteHref(site.slug, "c", slug),
          },
          { label: title },
        ]}
      />
      <EditHeader
        title={title}
        status={document.status}
        updatedAt={document.updatedAt}
        createdAt={document.createdAt}
      >
        {canUpdate && (
          <StatusActions
            status={document.status}
            action={(status: ContentStatus) =>
              setDocumentStatusAction.bind(null, site.slug, slug, id, status)
            }
          />
        )}
        {canDelete && (
          <ActionForm action={deleteThisDocument} className="text-right">
            <Button type="submit" variant="danger">
              Delete
            </Button>
          </ActionForm>
        )}
        {canUpdate && (
          <Button type="submit" form={formId}>
            Save
          </Button>
        )}
      </EditHeader>

      <ActionForm
        id={formId}
        action={updateThisDocument}
        successMessage="Saved."
        guardUnsaved={canUpdate}
      >
        <div key={document.updatedAt.toISOString()}>
          <FieldLayout
            fields={config.fields}
            render={(field) => (
              <FieldInput
                field={field}
                defaultValue={data[field.name]}
                {...editor}
                slugFrom={
                  field.name === config.slugField
                    ? config.titleField
                    : undefined
                }
                disabled={!canUpdate}
              />
            )}
          />
        </div>
      </ActionForm>
    </div>
  );
}
