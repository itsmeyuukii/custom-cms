import type { ContentStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TextLink } from "@/components/ui/text";
import {
  listHref,
  type AdminList,
  type AdminListQuery,
} from "@/sites/admin-list";

// The one list view pages and every collection share
// (docs/ADMIN_UI_PLAN.md §6): search, status filter, a table and
// pagination, all driven by the URL so it works without JavaScript.

export const statusColors = {
  DRAFT: "yellow",
  PUBLISHED: "green",
  ARCHIVED: "zinc",
} as const;

export const statusLabels: Record<ContentStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export type ListViewItem = {
  id: string;
  title: string;
  href: string;
  slug: string | null;
  status: ContentStatus;
  updatedAt: Date;
};

export function ListView({
  title,
  baseHref,
  query,
  list,
  createHref,
  createLabel = "Create new",
  emptyLabel,
}: {
  title: string;
  baseHref: string;
  query: AdminListQuery;
  list: AdminList<ListViewItem>;
  createHref?: string;
  createLabel?: string;
  emptyLabel: string;
}) {
  const filtered = Boolean(query.q || query.status);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-fg">{title}</h1>
        {createHref && <ButtonLink href={createHref}>{createLabel}</ButtonLink>}
      </div>

      <form
        method="get"
        action={baseHref}
        role="search"
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        <div className="w-full max-w-xs">
          <Input
            type="search"
            name="q"
            aria-label="Search"
            placeholder="Search by title or slug"
            defaultValue={query.q}
          />
        </div>
        <div className="w-44">
          <Select
            name="status"
            aria-label="Status"
            defaultValue={query.status ?? ""}
          >
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        {filtered && (
          <Link href={baseHref} className="text-sm text-fg-muted hover:text-fg">
            Clear
          </Link>
        )}
        <span className="ml-auto text-sm text-fg-muted">
          {list.total} {list.total === 1 ? "result" : "results"}
        </span>
      </form>

      <Table className="mt-4">
        <TableHead>
          <TableRow header>
            <TableHeader>Title</TableHeader>
            <TableHeader>Slug</TableHeader>
            <TableHeader>Status</TableHeader>
            <TableHeader>Modified</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {list.items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <TextLink href={item.href} className="font-medium">
                  {item.title}
                </TextLink>
              </TableCell>
              <TableCell className="text-fg-muted">
                {item.slug ? `/${item.slug}` : "—"}
              </TableCell>
              <TableCell>
                <Badge color={statusColors[item.status]}>
                  {statusLabels[item.status]}
                </Badge>
              </TableCell>
              <TableCell className="text-fg-muted">
                {item.updatedAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </TableCell>
            </TableRow>
          ))}
          {list.items.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={4}
                className="py-8 text-center text-fg-subtle"
              >
                {filtered ? "Nothing matches these filters." : emptyLabel}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      {list.pageCount > 1 && (
        <nav
          aria-label="Pagination"
          className="mt-4 flex items-center justify-between text-sm"
        >
          {query.page > 1 ? (
            <Link
              href={listHref(baseHref, { ...query, page: query.page - 1 })}
              className="text-fg-soft hover:text-fg"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-fg-muted">
            Page {query.page} of {list.pageCount}
          </span>
          {query.page < list.pageCount ? (
            <Link
              href={listHref(baseHref, { ...query, page: query.page + 1 })}
              className="text-fg-soft hover:text-fg"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
