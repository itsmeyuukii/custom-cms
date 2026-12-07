"use server";

import { revalidatePath } from "next/cache";
import { type FormState, toFormState } from "@/lib/form-errors";
import { requirePermission } from "@/lib/rbac";
import { siteHref } from "@/sites/nav";
import { addRedirect, deleteRedirect } from "@/sites/redirects";

// docs/SEO_PLAN.md §5. `siteSlug` is bound by the Redirects page.

export async function addRedirectAction(
  siteSlug: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission("sites:settings");
  return toFormState(async () => {
    await addRedirect(
      siteSlug,
      String(formData.get("from") ?? ""),
      String(formData.get("to") ?? ""),
    );
    revalidatePath(siteHref(siteSlug, "redirects"));
  });
}

export async function deleteRedirectAction(
  siteSlug: string,
  id: string,
): Promise<FormState> {
  await requirePermission("sites:settings");
  return toFormState(async () => {
    await deleteRedirect(siteSlug, id);
    revalidatePath(siteHref(siteSlug, "redirects"));
  });
}
