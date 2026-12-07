"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type FormState, toFormState, UserError } from "@/lib/form-errors";
import { requirePermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { siteHref } from "@/sites/nav";
import { getSiteConfig, siteBlocks } from "@/sites/registry";
import { parsePageForm } from "@/sites/page-form";
import { publishPage, savePageDraft } from "@/sites/page-save";
import { discardDraft } from "@/lib/versions";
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
 * Saves a page's edit form (docs/ADMIN_UI_PLAN.md §5, §6). The submit
 * button's `_intent` picks: "draft" (pages:edit) stores a version and
 * leaves the live page alone; "publish" (pages:publish) writes it live.
 * Ctrl/Cmd+S submits with no button, so saves a draft.
 */
export async function savePage(
  pageId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const publish = formData.get("_intent") === "publish";
  const session = await requirePermission(
    publish ? "pages:publish" : "pages:edit",
  );

  const state = await toFormState(async () => {
    const input = parsePageForm(formData);
    const page = await prisma.page.findUniqueOrThrow({
      where: { id: pageId },
      select: { slug: true, site: { select: { slug: true } } },
    });
    const site = getSiteConfig(page.site.slug);
    if (!site) throw new Error(`Unknown site: "${page.site.slug}"`);
    const options = {
      allowedBlocks: siteBlocks(site).map((block) => block.key),
      authorId: session.user.id,
    };

    if (publish) await publishPage(pageId, input, options);
    else await savePageDraft(pageId, input, options);

    revalidatePath(siteHref(site.slug, "pages", pageId));
    revalidatePath(siteHref(site.slug, "pages"));
    if (publish) {
      revalidatePath(`/sites/${site.slug}/${page.slug}`);
      revalidatePath(`/sites/${site.slug}/${input.slug}`);
    }
  });
  return state.error === null
    ? { error: null, message: publish ? "Published." : "Draft saved." }
    : state;
}

/** Drops the drafts saved since the page was last published. */
export async function discardPageDraft(pageId: string) {
  await requirePermission("pages:edit");
  const page = await prisma.page.findUniqueOrThrow({
    where: { id: pageId },
    select: { site: { select: { slug: true } } },
  });
  await discardDraft({ pageId });
  revalidatePath(siteHref(page.site.slug, "pages", pageId));
}

export async function setPageStatus(
  pageId: string,
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED",
) {
  // Publishing as-is needs pages:publish (docs/ADMIN_UI_PLAN.md §5, which
  // also gave the Editor role that key); unpublishing and archiving need
  // pages:edit.
  await requirePermission(
    status === "PUBLISHED" ? "pages:publish" : "pages:edit",
  );

  const page = await prisma.page.update({
    where: { id: pageId },
    data: { status },
    select: { slug: true, site: { select: { slug: true } } },
  });

  revalidatePath(siteHref(page.site.slug, "pages", pageId));
  revalidatePath(siteHref(page.site.slug, "pages"));
  revalidatePath(`/sites/${page.site.slug}/${page.slug}`);
}
