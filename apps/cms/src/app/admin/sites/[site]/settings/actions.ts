"use server";

import { revalidatePath } from "next/cache";
import { type FormState, toFormState, UserError } from "@/lib/form-errors";
import { requirePermission } from "@/lib/rbac";
import { parseFormData } from "@/fields/formData";
import { parseSiteDomain } from "@/sites/domain";
import { siteHref } from "@/sites/nav";
import { getSiteConfig } from "@/sites/registry";
import { saveSiteSettings, settingsFields } from "@/sites/settings";
import { setSiteDomain } from "@/sites/site";

/** docs/MULTI_SITE_PLAN.md §4. `siteSlug` is bound by the settings page. */
export async function updateSiteDomain(
  siteSlug: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("sites:manage");
  if (!getSiteConfig(siteSlug)) throw new Error(`Unknown site: "${siteSlug}"`);

  return toFormState(async () => {
    const parsed = parseSiteDomain(String(formData.get("domain") ?? ""), {
      dev: process.env.NODE_ENV === "development",
    });
    if (!parsed.ok) throw new UserError(parsed.message);

    await setSiteDomain(siteSlug, parsed.domain);
    revalidatePath(siteHref(siteSlug, "settings"));
  });
}

/**
 * docs/BLOCK_LIBRARIES_PLAN.md §2, docs/SEO_PLAN.md §2: the site's details
 * (its config's `settings` fields) and SEO defaults. `siteSlug` is bound
 * by the settings page.
 */
export async function updateSiteSettings(
  siteSlug: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("sites:settings");
  const site = getSiteConfig(siteSlug);
  if (!site) throw new Error(`Unknown site: "${siteSlug}"`);
  const fields = settingsFields(site);

  return toFormState(async () => {
    await saveSiteSettings(siteSlug, parseFormData(fields, formData));
    revalidatePath(siteHref(siteSlug, "settings"));
  });
}
