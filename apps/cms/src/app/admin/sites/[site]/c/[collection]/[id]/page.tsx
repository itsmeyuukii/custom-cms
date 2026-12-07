import type { ContentStatus } from "@prisma/client";
import { notFound } from "next/navigation";
import {
  EditHeader,
  FieldLayout,
  StatusActions,
  VersionBanner,
  VersionList,
} from "@/components/admin/EditView";
import { listVersions } from "@/lib/versions";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireSiteCollection } from "@/sites/admin";
import { hasCollectionAccess } from "@/collections/access";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { seoTabHeaders } from "@/components/admin/seo-tab";
import { documentData } from "@/collections/serialize";
import { ActionForm } from "@/components/ui/action-form";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  updateDocumentAction,
  deleteDocumentAction,
  discardDocumentDraftAction,
  setDocumentStatusAction,
} from "../actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { siteHref } from "@/sites/nav";
import { documentPathPrefix } from "@/sites/preview-link";
import { sitePreviewReady } from "@/sites/preview-route";
import { documentTitle } from "@/collections/title";

// A collection document's edit view (docs/ADMIN_UI_PLAN.md §5, §6):
// drafts, publishing and versions, as for pages.

export default async function EditDocument({
  params,
  searchParams,
}: {
  params: Promise<{ site: string; collection: string; id: string }>;
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const { site: siteSlug, collection: slug, id } = await params;
  const { version: versionParam } = await searchParams;
  const { site, config } = requireSiteCollection(siteSlug, slug);

  const [document, session] = await Promise.all([
    // A document opened under another site's URL isn't found here.
    prisma.document.findFirst({
      where: { id, collection: slug, site: { slug: site.slug } },
    }),
    auth(),
  ]);
  if (!document) notFound();

  const roleSlugs = session?.user?.roleSlugs;
  const [canUpdate, canPublish, canDelete, versions] = await Promise.all([
    hasCollectionAccess(roleSlugs, config, "update"),
    hasCollectionAccess(roleSlugs, config, "publish"),
    hasCollectionAccess(roleSlugs, config, "delete"),
    listVersions({ documentId: document.id }),
  ]);
  const draft = versions[0]?.kind === "DRAFT" ? versions[0] : null;
  const opened =
    typeof versionParam === "string"
      ? versions.find((version) => version.id === versionParam)
      : undefined;
  const shown = opened ?? draft;

  const data: Record<string, unknown> =
    shown &&
    typeof shown.snapshot === "object" &&
    shown.snapshot !== null &&
    !Array.isArray(shown.snapshot)
      ? (shown.snapshot as Record<string, unknown>)
      : documentData(config, document);
  const editor = await loadEditor(
    config.fields,
    document.siteId,
    data,
    session?.user?.roleSlugs,
  );
  // Until posts have pages on the site, their address is a guess.
  const tabHeaders = await seoTabHeaders(site, config.fields, {
    titleField: config.titleField,
    slugField: config.slugField,
    pathPrefix: documentPathPrefix(site, slug, config.slugField),
  });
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
  const documentHref = siteHref(site.slug, "c", slug, id);
  // Only for collections the site shows (docs/SITE_PREVIEW_PLAN.md §4).
  const previewUrl =
    canUpdate && site.preview?.[slug] && (await sitePreviewReady(site.slug))
      ? `${siteHref(site.slug, "preview")}?collection=${slug}&id=${id}`
      : undefined;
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
        updatedAt={versions[0]?.createdAt ?? document.updatedAt}
        createdAt={document.createdAt}
      >
        {previewUrl && (
          <ButtonLink href={previewUrl} target="_blank" variant="secondary">
            Preview
          </ButtonLink>
        )}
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
          <Button
            type="submit"
            form={formId}
            name="_intent"
            value="draft"
            variant="secondary"
          >
            Save draft
          </Button>
        )}
        {canPublish && (
          <Button type="submit" form={formId} name="_intent" value="publish">
            Publish changes
          </Button>
        )}
      </EditHeader>

      {opened ? (
        <VersionBanner
          kind="version"
          savedAt={opened.createdAt}
          authorName={opened.authorName}
          backHref={documentHref}
        />
      ) : (
        draft && (
          <VersionBanner
            kind="draft"
            savedAt={draft.createdAt}
            authorName={draft.authorName}
            discard={
              canUpdate
                ? discardDocumentDraftAction.bind(null, site.slug, slug, id)
                : undefined
            }
            previewHref={previewUrl}
          />
        )
      )}

      <ActionForm
        id={formId}
        action={updateThisDocument}
        successMessage="Saved."
        guardUnsaved={canUpdate}
      >
        <div
          key={`${document.updatedAt.toISOString()}:${versions[0]?.id}:${opened?.id}`}
        >
          <FieldLayout
            fields={config.fields}
            tabHeaders={tabHeaders}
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
            extraTabs={[
              {
                label: "Versions",
                content: (
                  <VersionList
                    versions={versions}
                    hrefFor={(versionId) =>
                      `${documentHref}?version=${versionId}`
                    }
                  />
                ),
              },
            ]}
          />
        </div>
      </ActionForm>
    </div>
  );
}
