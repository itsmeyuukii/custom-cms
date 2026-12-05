// `?page=&pageSize=` for the public list endpoints (CLAUDE.md "REST API
// conventions"): offset pagination, pageSize capped at 100. Anything
// that isn't a whole number of 1 or more is refused rather than handed
// to Prisma as NaN or a negative offset.

export const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 10;

export type PaginationResult =
  { ok: true; page: number; pageSize: number } | { ok: false; message: string };

function wholeNumber(
  params: URLSearchParams,
  name: string,
  fallback: number,
): number | null {
  const raw = params.get(name);
  if (raw === null) return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 1 ? value : null;
}

export function parsePagination(params: URLSearchParams): PaginationResult {
  const page = wholeNumber(params, "page", 1);
  if (page === null) {
    return { ok: false, message: '"page" must be a whole number of 1 or more' };
  }
  const pageSize = wholeNumber(params, "pageSize", DEFAULT_PAGE_SIZE);
  if (pageSize === null) {
    return {
      ok: false,
      message: '"pageSize" must be a whole number of 1 or more',
    };
  }
  return { ok: true, page, pageSize: Math.min(pageSize, MAX_PAGE_SIZE) };
}
