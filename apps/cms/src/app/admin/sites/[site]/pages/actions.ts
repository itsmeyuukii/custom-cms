"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type FormState, toFormState, UserError } from "@/lib/form-errors";
import { requirePermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { siteHref } from "@/sites/nav";
import { getSiteConfig, siteBlocks } from "@/sites/registry";
import { parsePageForm } from "@/sites/page-form";
import { savePageContent } from "@/sites/page-save";
import { ensureSite } from "@/sites/site";

/**
 * `siteSlug` is bound by the admin route, never read from the form
 * (docs/MULTI_SITE_PLAN.md §3).
 */
export async function createPage(
  siteSlug: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requirePermission("pages:create");
  if (!getSiteConfig(siteSlug)) throw new Error(`Unknown site: "${siteSlug}"`);

  return toFormState(async () => {
    const title = String(formData.get("title") ?? "").trim();
    const slug = String(formData.get("slug") ?? "").trim();

    if (!title || !slug) throw new UserError("Title and slug are required");

    const site = await ensureSite(siteSlug);
    const page = await prisma.page.create({
      data: {
        siteId: site.id,
        title,
        slug,
        authorId: session.user.id,
      },
    });

    revalidatePath(siteHref(siteSlug, "pages"));
    redirect(siteHref(siteSlug, "pages", page.id));
  });
}

/**
 * Saves a page's edit form (docs/ADMIN_UI_PLAN.md §6): its fields and
 * every block, in one go. Saves go live, as status changes do.
 */
export async function savePage(
  pageId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("pages:edit");

  return toFormState(async () => {
    const input = parsePageForm(formData);
    const page = await prisma.page.findUniqueOrThrow({
      where: { id: pageId },
      select: { slug: true, site: { select: { slug: true } } },
    });
    const site = getSiteConfig(page.site.slug);
    if (!site) throw new Error(`Unknown site: "${page.site.slug}"`);

    await savePageContent(pageId, input, {
      allowedBlocks: siteBlocks(site).map((block) => block.key),
    });

    revalidatePath(siteHref(site.slug, "pages", pageId));
    revalidatePath(siteHref(site.slug, "pages"));
    revalidatePath(`/sites/${site.slug}/${page.slug}`);
    revalidatePath(`/sites/${site.slug}/${input.slug}`);
  });
}

export async function setPageStatus(
  pageId: string,
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED",
) {
  // Gated on pages:edit rather than pages:publish so this matches today's
  // behavior exactly (WRITE_ROLES let an editor set any status) — the
  // seeded Editor role doesn't hold pages:publish yet, and giving this
  // one action a stricter check than the rest of the write surface would
  // be a silent capability regression, not a mechanical migration.
  await requirePermission("pages:edit");

  const page = await prisma.page.update({
    where: { id: pageId },
    data: { status },
    select: { site: { select: { slug: true } } },
  });

  revalidatePath(siteHref(page.site.slug, "pages", pageId));
  revalidatePath(siteHref(page.site.slug, "pages"));
}
