import type { ContentStatus } from "@prisma/client";
import { notFound } from "next/navigation";
import {
  EditHeader,
  FieldLayout,
  StatusActions,
} from "@/components/admin/EditView";
import { ActionForm } from "@/components/ui/action-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, ButtonLink } from "@/components/ui/button";
import { FieldInput } from "@/fields/FieldInput";
import { loadEditor } from "@/fields/editor/load";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { pageFields } from "@/sites/page-fields";
import { siteBlocks } from "@/sites/registry";
import { savePage, setPageStatus } from "../actions";

// The page edit view (docs/ADMIN_UI_PLAN.md §6): one form for the page
// and all its blocks, which are edited, reordered, hidden and removed
// inline. Saving goes live; status changes are their own buttons.

export default async function EditPage({
  params,
}: {
  params: Promise<{ site: string; id: string }>;
}) {
  const { site: siteSlug, id } = await params;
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

  const canWrite = await hasPermission(session?.user?.roleSlugs, "pages:edit");

  // Only the blocks the site allows (docs/MULTI_SITE_PLAN.md §1).
  const fields = pageFields(siteBlocks(site).map((block) => block.key));
  const data: Record<string, unknown> = {
    title: page.title,
    slug: page.slug,
    seoTitle: page.seoTitle ?? "",
    seoDesc: page.seoDesc ?? "",
    blocks: page.blocks.map((block) => ({
      id: block.id,
      component: block.component.key,
      data: block.data,
      hidden: block.hidden,
    })),
  };
  const editor = await loadEditor(
    fields,
    page.siteId,
    data,
    session?.user?.roleSlugs,
  );

  // The site's own frontend once its domain is set (MULTI_SITE_PLAN §4),
  // until then the CMS's own render of it.
  const liveUrl = page.site.domain
    ? `${page.site.domain}/${page.slug}`
    : `/sites/${site.slug}/${page.slug}`;
  const formId = `page-${page.id}`;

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
        updatedAt={page.updatedAt}
        createdAt={page.createdAt}
      >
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
            <Button type="submit" form={formId}>
              Save
            </Button>
          </>
        )}
      </EditHeader>

      <ActionForm
        id={formId}
        action={savePage.bind(null, page.id)}
        successMessage="Saved."
        guardUnsaved={canWrite}
      >
        {/* Remounted after a save, so new blocks pick up their row ids. */}
        <div key={page.updatedAt.toISOString()}>
          <FieldLayout
            fields={fields}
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
          />
        </div>
      </ActionForm>
    </div>
  );
}
