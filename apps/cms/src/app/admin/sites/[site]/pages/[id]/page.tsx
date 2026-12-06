import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { siteBlocks } from "@/sites/registry";
import { FieldInput } from "@/fields/FieldInput";
import { mediaOptions, relationshipOptions } from "@/collections/options";
import type { MediaOption, RelationshipOption } from "@/fields/types";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { ActionForm } from "@/components/ui/action-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/fieldset";
import { Badge } from "@/components/ui/badge";
import { Text, TextLink } from "@/components/ui/text";
import { addBlock, setPageStatus } from "../actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

const statusColors = {
  DRAFT: "yellow",
  PUBLISHED: "green",
  ARCHIVED: "zinc",
} as const;

export default async function EditPage({
  params,
  searchParams,
}: {
  params: Promise<{ site: string; id: string }>;
  searchParams: Promise<{ add?: string | string[] }>;
}) {
  const { site: siteSlug, id } = await params;
  const site = requireSite(siteSlug);
  const { add } = await searchParams;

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

  // Blocks come from code (docs/TYPED_CONFIG_PLAN.md §3), by name.
  // `?add=<key>` opens the form generated from that block's fields.
  // Only the blocks the site allows (docs/MULTI_SITE_PLAN.md §1).
  const blockTypes = siteBlocks(site).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const canWrite = await hasPermission(session?.user?.roleSlugs, "pages:edit");

  const addBlockToPage = addBlock.bind(null, page.id);
  const adding = blockTypes.find((type) => type.key === add) ?? null;
  const [options, media] = adding
    ? await Promise.all([
        relationshipOptions(adding.fields, page.siteId),
        mediaOptions(adding.fields),
      ])
    : [{} as Record<string, RelationshipOption[]>, [] as MediaOption[]];

  // The site's own frontend once its domain is set (MULTI_SITE_PLAN §4),
  // until then the CMS's own render of it.
  const liveUrl = page.site.domain
    ? `${page.site.domain}/${page.slug}`
    : `/sites/${site.slug}/${page.slug}`;

  return (
    <div className="max-w-2xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          { label: "Pages", href: siteHref(site.slug, "pages") },
          { label: page.title },
        ]}
      />
      <div>
        <h1 className="text-2xl font-semibold text-fg">{page.title}</h1>
        <Text>
          /{page.slug}{" "}
          <Badge className="ml-1" color={statusColors[page.status]}>
            {page.status}
          </Badge>
        </Text>
      </div>

      {canWrite && (
        <div className="mt-4 flex gap-2">
          {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((status) => (
            <form
              key={status}
              action={setPageStatus.bind(null, page.id, status)}
            >
              <Button
                type="submit"
                variant="secondary"
                disabled={page.status === status}
              >
                Set {status}
              </Button>
            </form>
          ))}
        </div>
      )}

      <h2 className="mt-8 font-semibold text-fg">Blocks</h2>
      <ul className="mt-2 space-y-2">
        {page.blocks.map((block) => (
          <li
            key={block.id}
            className="rounded-lg border border-line p-3 text-sm"
          >
            <span className="font-medium text-fg">{block.component.name}</span>
            <pre className="mt-1 overflow-x-auto text-xs text-fg-muted">
              {JSON.stringify(block.data, null, 2)}
            </pre>
          </li>
        ))}
        {page.blocks.length === 0 && (
          <li>
            <Text className="text-fg-subtle">No blocks yet.</Text>
          </li>
        )}
      </ul>

      {canWrite && (
        <>
          <h2 className="mt-8 font-semibold text-fg">Add Block</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {blockTypes.map((type) => (
              <ButtonLink
                key={type.key}
                href={`${siteHref(site.slug, "pages", page.id)}?add=${type.key}`}
                variant={adding?.key === type.key ? "primary" : "secondary"}
                aria-current={adding?.key === type.key ? "true" : undefined}
              >
                Add {type.name}
              </ButtonLink>
            ))}
          </div>
          {adding && (
            <ActionForm
              key={adding.key}
              action={addBlockToPage}
              resetOnSuccess
              className="mt-4 rounded-lg border border-line p-4"
            >
              <h3 className="font-medium text-fg">{adding.name}</h3>
              {adding.description && <Text>{adding.description}</Text>}
              <input type="hidden" name="_component" value={adding.key} />
              <FieldGroup className="mt-4">
                {adding.fields.map((field) => (
                  <FieldInput
                    key={field.name}
                    field={field}
                    options={options[field.name]}
                    media={media}
                  />
                ))}
              </FieldGroup>
              <div className="mt-4 flex gap-2">
                <Button type="submit">Add Block</Button>
                <ButtonLink
                  href={siteHref(site.slug, "pages", page.id)}
                  variant="secondary"
                >
                  Cancel
                </ButtonLink>
              </div>
            </ActionForm>
          )}
        </>
      )}

      {page.status === "PUBLISHED" && (
        <TextLink
          href={liveUrl}
          target="_blank"
          className="mt-6 inline-block text-sm"
        >
          View live →
        </TextLink>
      )}
    </div>
  );
}
