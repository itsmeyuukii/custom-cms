// Query parameters of the public collection API
// (docs/RELATIONSHIPS_PLAN.md §5): `where[<field>]=<id>` filters a list
// and `populate=<field>[,<field>]` includes the related documents. Both
// take only the collection's top-level relationship fields, and populate
// also its upload fields (docs/UPLOAD_REFERENCES_PLAN.md §5). Pure: the
// database side is in ./find.ts.

import type { RelationshipField, UploadField } from "@/fields/types";
import { parsePagination } from "@/lib/pagination";
import type { CollectionConfig } from "./types";

export type ListQuery = {
  page: number;
  pageSize: number;
  /** Field name → the ids it must hold (one for a single field). */
  where: Record<string, string[]>;
  populate: string[];
  /** docs/BLOG_PLAN.md §1: a date field or timestamp; null keeps the default. */
  sort: { field: string; desc: boolean } | null;
};

export type QueryError = {
  ok: false;
  code:
    | "INVALID_PAGINATION"
    | "INVALID_FILTER"
    | "INVALID_POPULATE"
    | "INVALID_SORT";
  message: string;
};

export function relationshipField(
  config: CollectionConfig,
  name: string,
): RelationshipField | undefined {
  const field = config.fields.find((field) => field.name === name);
  return field?.type === "relationship" ? field : undefined;
}

/** A top-level field `populate` can expand: a relationship or an upload. */
export function populatableField(
  config: CollectionConfig,
  name: string,
): RelationshipField | UploadField | undefined {
  const field = config.fields.find((field) => field.name === name);
  return field?.type === "relationship" || field?.type === "upload"
    ? field
    : undefined;
}

function filterError(message: string): QueryError {
  return { ok: false, code: "INVALID_FILTER", message };
}

export function parsePopulate(
  config: CollectionConfig,
  params: URLSearchParams,
): { ok: true; populate: string[] } | QueryError {
  const names = params
    .getAll("populate")
    .flatMap((value) => value.split(","))
    .map((name) => name.trim())
    .filter(Boolean);
  for (const name of names) {
    if (!populatableField(config, name)) {
      return {
        ok: false,
        code: "INVALID_POPULATE",
        message: `Can't populate "${name}": not a relationship or upload field`,
      };
    }
  }
  return { ok: true, populate: [...new Set(names)] };
}

export function parseListQuery(
  config: CollectionConfig,
  params: URLSearchParams,
): { ok: true; query: ListQuery } | QueryError {
  const pagination = parsePagination(params);
  if (!pagination.ok) {
    return {
      ok: false,
      code: "INVALID_PAGINATION",
      message: pagination.message,
    };
  }

  const where: Record<string, string[]> = {};
  for (const key of new Set(params.keys())) {
    if (key === "where") {
      return filterError('"where" needs a field: where[<field>]=<id>');
    }
    const match = /^where\[(.*)\]$/.exec(key);
    if (!match) continue;
    const name = match[1];
    const field = relationshipField(config, name);
    if (!field) {
      return filterError(`Can't filter by "${name}": not a relationship field`);
    }
    const values = params.getAll(key);
    if (values.some((value) => value === "")) {
      return filterError(`"${key}" needs an id`);
    }
    if (!field.many && values.length > 1) {
      return filterError(`"${key}" takes one id`);
    }
    where[name] = values;
  }

  const populate = parsePopulate(config, params);
  if (!populate.ok) return populate;
  const sort = parseSort(config, params.get("sort"));
  if (sort !== null && "ok" in sort) return sort;

  return {
    ok: true,
    query: {
      page: pagination.page,
      pageSize: pagination.pageSize,
      where,
      populate: populate.populate,
      sort,
    },
  };
}

/**
 * One JSONB containment pattern for every filter: `data @> pattern`
 * holds exactly when each field holds its id (or, for a `many` field,
 * all of its ids), so the filters AND together.
 */
export function wherePattern(
  config: CollectionConfig,
  where: Record<string, string[]>,
): Record<string, string | string[]> {
  const pattern: Record<string, string | string[]> = {};
  for (const [name, ids] of Object.entries(where)) {
    pattern[name] = relationshipField(config, name)?.many ? ids : ids[0];
  }
  return pattern;
}

/** The timestamps any collection can be sorted by. */
export const SORT_TIMESTAMPS = ["createdAt", "updatedAt"] as const;

/**
 * `sort=<field>` or `sort=-<field>` (descending): one of the collection's
 * top-level date fields or a timestamp (docs/BLOG_PLAN.md §1).
 */
export function parseSort(
  config: CollectionConfig,
  raw: string | null,
): ListQuery["sort"] | QueryError {
  if (raw === null) return null;
  const desc = raw.startsWith("-");
  const field = desc ? raw.slice(1) : raw;
  const allowed =
    (SORT_TIMESTAMPS as readonly string[]).includes(field) ||
    config.fields.some((f) => f.name === field && f.type === "date");
  if (!allowed) {
    return {
      ok: false,
      code: "INVALID_SORT",
      message: `Can't sort by "${raw}": sort takes a date field, createdAt or updatedAt, with - for newest first`,
    };
  }
  return { field, desc };
}
