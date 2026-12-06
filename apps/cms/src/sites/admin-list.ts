// The admin's lists of pages and documents (docs/ADMIN_UI_PLAN.md §6):
// searched by title, filtered by status and paginated, with the filters
// in the URL (?q=&status=&page=) so a list can be linked to.

import type { ContentStatus, Prisma } from "@prisma/client";
import { documentTitle } from "@/collections/title";
import type { CollectionConfig } from "@/collections/types";
import { prisma } from "@/lib/prisma";

export const ADMIN_PAGE_SIZE = 20;
const MAX_SEARCH_LENGTH = 100;
const STATUSES: readonly ContentStatus[] = ["DRAFT", "PUBLISHED", "ARCHIVED"];

export type AdminListQuery = {
  q: string;
  status?: ContentStatus;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** The list's filters from a page's searchParams; bad values are ignored. */
export function parseAdminList(params: SearchParams): AdminListQuery {
  const q = first(params.q).trim().slice(0, MAX_SEARCH_LENGTH);
  const rawStatus = first(params.status);
  const status = STATUSES.find((s) => s === rawStatus);
  const rawPage = first(params.page);
  const page = /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  return {
    q,
    status,
    page: page >= 1 && Number.isSafeInteger(page) ? page : 1,
  };
}

/** The list's URL with these filters, leaving out the defaults. */
export function listHref(base: string, query: AdminListQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}

export type AdminList<T> = {
  items: T[];
  total: number;
  pageCount: number;
};

function paging(query: AdminListQuery) {
  return {
    skip: (query.page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
  };
}

function result<T>(items: T[], total: number): AdminList<T> {
  return {
    items,
    total,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  };
}

/** A site's pages, most recently edited first. */
export async function listPages(siteId: string, query: AdminListQuery) {
  const where: Prisma.PageWhereInput = {
    siteId,
    ...(query.status && { status: query.status }),
    ...(query.q && {
      OR: [
        { title: { contains: query.q, mode: "insensitive" } },
        { slug: { contains: query.q, mode: "insensitive" } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.page.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
      },
      ...paging(query),
    }),
    prisma.page.count({ where }),
  ]);
  return result(items, total);
}

/**
 * A collection's documents on a site, most recently edited first, each
 * named by its title field. The search matches the slug (ignoring case)
 * or the title field (JSON, so case-sensitive).
 */
export async function listDocuments(
  siteId: string,
  config: CollectionConfig,
  query: AdminListQuery,
) {
  const where: Prisma.DocumentWhereInput = {
    siteId,
    collection: config.slug,
    ...(query.status && { status: query.status }),
    ...(query.q && {
      OR: [
        { slug: { contains: query.q, mode: "insensitive" } },
        ...(config.titleField
          ? [
              {
                data: {
                  path: [config.titleField],
                  string_contains: query.q,
                },
              },
            ]
          : []),
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.document.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        slug: true,
        status: true,
        updatedAt: true,
        data: true,
      },
      ...paging(query),
    }),
    prisma.document.count({ where }),
  ]);
  const items = rows.map(({ data, ...row }) => ({
    ...row,
    title: documentTitle(config, { ...row, data }),
  }));
  return result(items, total);
}
