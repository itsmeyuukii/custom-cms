"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ContentStatus } from "@prisma/client";
import { collectionRegistry } from "@/collections/registry";
import { parseDocumentFormData } from "@/collections/formData";
import { type FormState, toFormState } from "@/lib/form-errors";
import { siteHref } from "@/sites/nav";
import {
  createDocument,
  discardDocumentDraft,
  publishDocument,
  saveDocumentDraft,
  deleteDocument,
  setDocumentStatus,
} from "@/collections/actions";

// Each action is bound by its admin page to the site in the URL
// (docs/MULTI_SITE_PLAN.md §4). Create writes to that site; the others
// act on the document by id, within its own site, and use the slug only
// for the paths they revalidate and redirect to.

function requireConfig(collectionSlug: string) {
  const config = collectionRegistry[collectionSlug];
  if (!config) throw new Error(`Unknown collection: "${collectionSlug}"`);
  return config;
}

export async function createDocumentAction(
  siteSlug: string,
  collectionSlug: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const config = requireConfig(collectionSlug);

  return toFormState(async () => {
    const input = parseDocumentFormData(config, formData);
    const document = await createDocument(siteSlug, collectionSlug, input);

    revalidatePath(siteHref(siteSlug, "c", collectionSlug));
    redirect(siteHref(siteSlug, "c", collectionSlug, document.id));
  });
}

export async function updateDocumentAction(
  siteSlug: string,
  collectionSlug: string,
  id: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const config = requireConfig(collectionSlug);

  // The submit button's `_intent` (docs/ADMIN_UI_PLAN.md §5): "publish"
  // writes it live; anything else (Save draft, Ctrl/Cmd+S) is a draft.
  const publish = formData.get("_intent") === "publish";

  const state = await toFormState(async () => {
    const input = parseDocumentFormData(config, formData);
    if (publish) await publishDocument(id, input);
    else await saveDocumentDraft(id, input);

    revalidatePath(siteHref(siteSlug, "c", collectionSlug));
    revalidatePath(siteHref(siteSlug, "c", collectionSlug, id));
  });
  return state.error === null
    ? { error: null, message: publish ? "Published." : "Draft saved." }
    : state;
}

/** Drops the drafts saved since the document was last published. */
export async function discardDocumentDraftAction(
  siteSlug: string,
  collectionSlug: string,
  id: string,
) {
  await discardDocumentDraft(id);
  revalidatePath(siteHref(siteSlug, "c", collectionSlug, id));
}

export async function setDocumentStatusAction(
  siteSlug: string,
  collectionSlug: string,
  id: string,
  status: ContentStatus,
) {
  await setDocumentStatus(id, status);

  revalidatePath(siteHref(siteSlug, "c", collectionSlug));
  revalidatePath(siteHref(siteSlug, "c", collectionSlug, id));
}

export async function deleteDocumentAction(
  siteSlug: string,
  collectionSlug: string,
  id: string,
): Promise<FormState> {
  // Bound to (siteSlug, collectionSlug, id), used as an ActionForm action;
  // the form has no fields. A refusal (still referenced,
  // RELATIONSHIPS_PLAN §3) is shown on the form; anything else still
  // reaches the error screen.
  const state = await toFormState(() => deleteDocument(id));
  if (state.error) return state;

  revalidatePath(siteHref(siteSlug, "c", collectionSlug));
  redirect(siteHref(siteSlug, "c", collectionSlug));
}
