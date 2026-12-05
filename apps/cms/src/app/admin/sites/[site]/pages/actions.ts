"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { blockConfigs, isBlockKey } from "@/components/blocks/configs";
import { parseFormData } from "@/fields/formData";
import { assertValidBlock } from "@/lib/block-validation";
import { type FormState, toFormState, UserError } from "@/lib/form-errors";
import { requirePermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { assertReferencesExist } from "@/lib/references";
import { siteHref } from "@/sites/nav";
import { getSiteConfig, siteBlocks } from "@/sites/registry";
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

export async function addBlock(
  pageId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("pages:edit");

  return toFormState(async () => {
    // The form is generated from the block's fields (TYPED_CONFIG_PLAN
    // phase 5); `_component` can't clash with a field name.
    const componentKey = String(formData.get("_component") ?? "");
    if (!isBlockKey(componentKey)) {
      throw new UserError(`Unknown component "${componentKey}"`);
    }
    const data = parseFormData(blockConfigs[componentKey].fields, formData);

    // Against the block's config in code, before anything is written
    // (docs/BLOCK_VALIDATION_PLAN.md, TYPED_CONFIG_PLAN.md §3).
    const key = assertValidBlock(componentKey, data);
    const { name, description } = blockConfigs[key];

    // Only a block the page's site allows (docs/MULTI_SITE_PLAN.md §1).
    const page = await prisma.page.findUniqueOrThrow({
      where: { id: pageId },
      select: { siteId: true, site: { select: { slug: true } } },
    });
    const site = getSiteConfig(page.site.slug);
    if (!site || !siteBlocks(site).some((block) => block.key === key)) {
      throw new UserError(`"${name}" blocks aren't used on this site`);
    }

    // The Component row exists for Block.componentId; it's created the
    // first time a block type is used, and its name follows the code.
    const component = await prisma.component.upsert({
      where: { key },
      update: { name, description },
      create: { key, name, description },
    });

    // Relationship targets checked and locked with the write
    // (docs/RELATIONSHIPS_PLAN.md §2), on the page's own site.
    await prisma.$transaction(async (tx) => {
      await assertReferencesExist(
        tx,
        blockConfigs[key].fields,
        data,
        page.siteId,
      );

      const lastBlock = await tx.block.findFirst({
        where: { pageId },
        orderBy: { order: "desc" },
      });

      await tx.block.create({
        data: {
          pageId,
          componentId: component.id,
          order: (lastBlock?.order ?? -1) + 1,
          data: data as object,
        },
      });
    });

    revalidatePath(siteHref(page.site.slug, "pages", pageId));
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
