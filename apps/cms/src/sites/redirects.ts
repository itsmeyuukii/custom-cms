// Redirects (docs/SEO_PLAN.md §5): an old address of a page and where it
// lives now, so links and search rankings survive a slug change. Written
// when a published page is published under a new slug, or by hand from
// the site's Redirects page. Both ends are paths on the same site: the
// public endpoint can never send a visitor to another domain.

import type { Prisma } from "@prisma/client";
import { safePreviewPath } from "@custom-cms/preview";
import { apiError, apiSuccess } from "@/lib/api-response";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import type { SiteConfig } from "./define";
import { pagePath } from "./preview-link";
import { getSiteConfig, siteRegistry } from "./registry";
import { ensureSite, findSiteId } from "./site";

type Sites = { sites?: Record<string, SiteConfig> };

/** A plain path on the site ("/", "/about"), trailing slash dropped. */
export function parseRedirectPath(
  input: string,
): { ok: true; path: string } | { ok: false; message: string } {
  const trimmed = input.trim();
  const path =
    trimmed.length > 1 && trimmed.endsWith("/")
      ? trimmed.slice(0, -1)
      : trimmed;
  if (!safePreviewPath(path) || /[?#]/.test(path)) {
    return {
      ok: false,
      message: `"${input.trim()}" isn't a path on the site: start with /, like /about`,
    };
  }
  return { ok: true, path };
}

/**
 * Points `from` at `to` inside a write's transaction: redirects that led
 * to `from` now lead to `to` (no chains), nothing redirects away from a
 * live page's address (`to` included), and nothing redirects to itself.
 */
async function point(
  tx: Prisma.TransactionClient,
  siteId: string,
  from: string,
  to: string,
) {
  await tx.redirect.updateMany({ where: { siteId, to: from }, data: { to } });
  await tx.redirect.deleteMany({ where: { siteId, from: to } });
  await tx.redirect.upsert({
    where: { siteId_from: { siteId, from } },
    update: { to },
    create: { siteId, from, to },
  });
}

/**
 * A page is being published as `newSlug`. Nothing redirects away from its
 * address any more (the page wins), and if it was live under another slug
 * the old address redirects to the new one. The home page lives at /
 * whatever its slug history, so a change to or from "home" leaves none.
 */
export async function recordPublish(
  tx: Prisma.TransactionClient,
  siteId: string,
  before: { slug: string; status: string },
  newSlug: string,
) {
  const to = pagePath(newSlug);
  await tx.redirect.deleteMany({ where: { siteId, from: to } });
  const { slug } = before;
  if (before.status !== "PUBLISHED" || slug === newSlug) return;
  if (slug === "home" || newSlug === "home") return;
  await point(tx, siteId, pagePath(slug), to);
}

/**
 * A document is being published with `data` (docs/BLOG_PLAN.md §5). Its
 * address comes from the site's preview map (a post at /blog/<slug>), so
 * a collection the site doesn't show gets none. As for pages: nothing
 * redirects away from its address, and if it was live at another one,
 * the old address redirects to the new. Documents whose address doesn't
 * follow their data (projects, all at /) never move.
 */
export async function recordDocumentPublish(
  tx: Prisma.TransactionClient,
  siteId: string,
  collection: string,
  before: { data: unknown; status: string },
  data: Record<string, unknown>,
  { sites = siteRegistry }: Sites = {},
) {
  const row = await tx.site.findUnique({
    where: { id: siteId },
    select: { slug: true },
  });
  const pathOf = row
    ? getSiteConfig(row.slug, sites)?.preview?.[collection]
    : undefined;
  if (!pathOf) return;
  const to = parseRedirectPath(pathOf(data));
  if (!to.ok) return;
  await tx.redirect.deleteMany({ where: { siteId, from: to.path } });
  if (before.status !== "PUBLISHED") return;
  const old =
    typeof before.data === "object" && before.data !== null
      ? (before.data as Record<string, unknown>)
      : {};
  const from = parseRedirectPath(pathOf(old));
  if (!from.ok || from.path === to.path) return;
  await point(tx, siteId, from.path, to.path);
}

export function listRedirects(siteId: string) {
  return prisma.redirect.findMany({
    where: { siteId },
    orderBy: { createdAt: "desc" },
  });
}

function requireSiteConfig(slug: string, sites: Record<string, SiteConfig>) {
  const site = getSiteConfig(slug, sites);
  if (!site) throw new Error(`Unknown site: "${slug}"`);
  return site;
}

/** Adds one by hand. Callers check the permission (sites:settings) first. */
export async function addRedirect(
  siteSlug: string,
  fromInput: string,
  toInput: string,
  { sites = siteRegistry }: Sites = {},
) {
  const site = requireSiteConfig(siteSlug, sites);
  const from = parseRedirectPath(fromInput);
  if (!from.ok) throw new UserError(`From: ${from.message}`);
  const to = parseRedirectPath(toInput);
  if (!to.ok) throw new UserError(`To: ${to.message}`);
  if (from.path === to.path) {
    throw new UserError("A redirect can't point at its own address");
  }

  const siteId = (await ensureSite(site.slug)).id;
  await prisma.$transaction(async (tx) => {
    const live = await tx.page.findFirst({
      where: {
        siteId,
        status: "PUBLISHED",
        slug: from.path === "/" ? "home" : from.path.slice(1),
      },
      select: { id: true },
    });
    if (live) {
      throw new UserError(
        `A published page lives at ${from.path}: change its slug instead`,
      );
    }
    await point(tx, siteId, from.path, to.path);
  });
}

/** Callers check the permission (sites:settings) first. */
export async function deleteRedirect(
  siteSlug: string,
  id: string,
  { sites = siteRegistry }: Sites = {},
) {
  const site = requireSiteConfig(siteSlug, sites);
  const siteId = await findSiteId(site.slug);
  if (!siteId) return;
  // Scoped to the site: another site's redirect isn't deleted from here.
  await prisma.redirect.deleteMany({ where: { id, siteId } });
}

/**
 * GET /api/v1/sites/<site>/redirects?path=/old: `{ to }` or a 404. Public
 * like the rest of the read API: a redirect only names paths.
 */
export async function redirectResponse(
  siteSlug: string,
  request: Request,
  { sites = siteRegistry }: Sites = {},
) {
  const site = getSiteConfig(siteSlug, sites);
  if (!site) {
    return apiError("SITE_NOT_FOUND", `Unknown site: "${siteSlug}"`, 404);
  }
  const path = parseRedirectPath(
    new URL(request.url).searchParams.get("path") ?? "",
  );
  if (!path.ok) return apiError("INVALID_PATH", path.message, 400);

  const siteId = await findSiteId(site.slug);
  const redirect = siteId
    ? await prisma.redirect.findUnique({
        where: { siteId_from: { siteId, from: path.path } },
        select: { to: true },
      })
    : null;
  if (!redirect) {
    return apiError("REDIRECT_NOT_FOUND", "No redirect from that path", 404);
  }
  return apiSuccess({ to: redirect.to });
}
