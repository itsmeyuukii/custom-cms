import type { ContentStatus } from "@prisma/client";
import { notFound } from "next/navigation";
import {
  EditHeader,
  FieldLayout,
  StatusActions,
  VersionBanner,
  VersionList,
} from "@/components/admin/EditView";
import { ActionForm } from "@/components/ui/action-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, ButtonLink } from "@/components/ui/button";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { seoTabHeaders } from "@/components/admin/seo-tab";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { listVersions } from "@/lib/versions";
import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { pageFields } from "@/sites/page-fields";
import { siteBlocks } from "@/sites/registry";
import { discardPageDraft, savePage, setPageStatus } from "../actions";

// The page edit view (docs/ADMIN_UI_PLAN.md §5, §6): one form for the
// page and all its blocks, edited, reordered, hidden and removed inline.
// "Save draft" keeps changes off the live page; "Publish changes" puts
// them live. The form opens the newest draft when there is one, or the
// version named by `?version=` (to restore it).

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default async function EditPage({
  params,
  searchParams,
}: {
  params: Promise<{ site: string; id: string }>;
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const { site: siteSlug, id } = await params;
  const { version: versionParam } = await searchParams;
  const site = requireSite(siteSlug);

  const [page, session] = await Promise.all([
    prisma.page.findFirst({
      // A page opened under another site's URL isn't found here.
      where: { id, site: { slug: site.slug } },
      include: {
        site: { select: { domain: true } },
        blocks: { orderBy: { order: "asc" }, include: { component: true } },
      },
    }),
    auth(),
  ]);
  if (!page) notFound();

  const roleSlugs = session?.user?.roleSlugs;
  const [canWrite, canPublish, versions] = await Promise.all([
    hasPermission(roleSlugs, "pages:edit"),
    hasPermission(roleSlugs, "pages:publish"),
    listVersions({ pageId: page.id }),
  ]);
  const draft = versions[0]?.kind === "DRAFT" ? versions[0] : null;
  const opened =
    typeof versionParam === "string"
      ? versions.find((version) => version.id === versionParam)
      : undefined;
  const shown = opened ?? draft;

  // Only the blocks the site allows (docs/MULTI_SITE_PLAN.md §1).
  const fields = pageFields(siteBlocks(site).map((block) => block.key));
  const live: Record<string, unknown> = {
    title: page.title,
    slug: page.slug,
    seoTitle: page.seoTitle ?? "",
    seoDesc: page.seoDesc ?? "",
    seoImage: page.seoImageId ?? "",
    noindex: page.noindex,
    canonical: page.canonical ?? "",
    blocks: page.blocks.map((block) => ({
      id: block.id,
      component: block.component.key,
      data: block.data,
      hidden: block.hidden,
    })),
  };
  const data =
    shown && isRecord(shown.snapshot)
      ? {
          ...shown.snapshot,
          seoTitle: shown.snapshot.seoTitle ?? "",
          seoDesc: shown.snapshot.seoDesc ?? "",
          seoImage: shown.snapshot.seoImage ?? "",
          noindex: shown.snapshot.noindex ?? false,
          canonical: shown.snapshot.canonical ?? "",
        }
      : live;
  const editor = await loadEditor(fields, page.siteId, data, roleSlugs);
  const tabHeaders = await seoTabHeaders(site, fields, { pathPrefix: "/" });

  // The site's own frontend once its domain is set (MULTI_SITE_PLAN §4),
  // until then the CMS's own render of it.
  const liveUrl = page.site.domain
    ? `${page.site.domain}/${page.slug}`
    : `/sites/${site.slug}/${page.slug}`;
  const pageHref = siteHref(site.slug, "pages", page.id);
  const formId = `page-${page.id}`;
  // The newest draft on the site itself, or the CMS's own render when the
  // site has no preview set up (docs/SITE_PREVIEW_PLAN.md §4).
  const previewUrl = `${siteHref(site.slug, "preview")}?page=${page.id}`;

  return (
    <div className="max-w-6xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          { label: "Pages", href: siteHref(site.slug, "pages") },
          { label: page.title },
        ]}
      />
      <EditHeader
        title={page.title}
        status={page.status}
        updatedAt={versions[0]?.createdAt ?? page.updatedAt}
        createdAt={page.createdAt}
      >
        {canWrite && (
          <ButtonLink href={previewUrl} target="_blank" variant="secondary">
            Preview
          </ButtonLink>
        )}
        {page.status === "PUBLISHED" && (
          <ButtonLink href={liveUrl} target="_blank" variant="secondary">
            View live
          </ButtonLink>
        )}
        {canWrite && (
          <>
            <StatusActions
              status={page.status}
              action={(status: ContentStatus) =>
                setPageStatus.bind(null, page.id, status)
              }
            />
            <Button
              type="submit"
              form={formId}
              name="_intent"
              value="draft"
              variant="secondary"
            >
              Save draft
            </Button>
          </>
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
          backHref={pageHref}
        />
      ) : (
        draft && (
          <VersionBanner
            kind="draft"
            savedAt={draft.createdAt}
            authorName={draft.authorName}
            discard={
              canWrite ? discardPageDraft.bind(null, page.id) : undefined
            }
            previewHref={canWrite ? previewUrl : undefined}
          />
        )
      )}

      <ActionForm
        id={formId}
        action={savePage.bind(null, page.id)}
        successMessage="Saved."
        guardUnsaved={canWrite}
      >
        {/* Remounted after each save, so the form shows what was saved
            (and new blocks pick up their row ids). */}
        <div
          key={`${page.updatedAt.toISOString()}:${versions[0]?.id}:${opened?.id}`}
        >
          <FieldLayout
            fields={fields}
            tabHeaders={tabHeaders}
            render={(field) => (
              <FieldInput
                field={field}
                defaultValue={data[field.name]}
                {...editor}
                disabled={!canWrite}
                slugFrom={field.name === "slug" ? "title" : undefined}
                pageBlocks={field.name === "blocks"}
              />
            )}
            extraTabs={[
              {
                label: "Versions",
                content: (
                  <VersionList
                    versions={versions}
                    hrefFor={(versionId) => `${pageHref}?version=${versionId}`}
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
