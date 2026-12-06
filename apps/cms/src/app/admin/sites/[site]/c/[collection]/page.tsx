import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { hasCollectionAccess } from "@/collections/access";
import { requireSiteCollection } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { ButtonLink } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
} from "@/components/ui/table";

const statusColors = {
  DRAFT: "yellow",
  PUBLISHED: "green",
  ARCHIVED: "zinc",
} as const;

export default async function CollectionList({
  params,
}: {
  params: Promise<{ site: string; collection: string }>;
}) {
  const { site: siteSlug, collection: slug } = await params;
  const { site, config } = requireSiteCollection(siteSlug, slug);

  const labelPlural = config.labelPlural ?? `${config.label}s`;

  const [documents, session] = await Promise.all([
    prisma.document.findMany({
      where: { collection: slug, site: { slug: site.slug } },
      orderBy: { updatedAt: "desc" },
    }),
    auth(),
  ]);

  const canCreate = await hasCollectionAccess(
    session?.user?.roleSlugs,
    config,
    "create",
  );

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-fg">{labelPlural}</h1>
        {canCreate && (
          <ButtonLink href={siteHref(site.slug, "c", slug, "new")}>
            New {config.label}
          </ButtonLink>
        )}
      </div>

      <Table className="mt-6">
        <TableHead>
          <TableRow header>
            <TableHeader>{config.slugField ? "Slug" : "ID"}</TableHeader>
            <TableHeader>Status</TableHeader>
            <TableHeader>Updated</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {documents.map((document) => (
            <TableRow key={document.id}>
              <TableCell>
                <TextLink href={siteHref(site.slug, "c", slug, document.id)}>
                  {document.slug ?? document.id}
                </TextLink>
              </TableCell>
              <TableCell>
                <Badge color={statusColors[document.status]}>
                  {document.status}
                </Badge>
              </TableCell>
              <TableCell className="text-fg-muted">
                {document.updatedAt.toLocaleDateString()}
              </TableCell>
            </TableRow>
          ))}
          {documents.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={3}
                className="py-6 text-center text-fg-subtle"
              >
                No {labelPlural.toLowerCase()} yet.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
