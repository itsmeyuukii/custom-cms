// What a page passes the field editor (docs/ADMIN_UI_PLAN.md §4): the
// form's relationship and upload choices, and "Upload new" only for
// someone allowed to upload.

import { uploadFromPicker } from "@/app/admin/media/actions";
import { editorOptions } from "@/collections/options";
import { hasPermission } from "@/lib/rbac";
import type { Field } from "../types";
import type { EditorOptions, UploadAction } from "./types";

export async function loadEditor(
  fields: readonly Field[],
  siteId: string | null,
  data: Record<string, unknown>,
  roleSlugs: string[] | undefined,
): Promise<{ options: EditorOptions; upload?: UploadAction }> {
  const [options, canUpload] = await Promise.all([
    editorOptions(fields, siteId, data),
    hasPermission(roleSlugs, "media:upload"),
  ]);
  return { options, upload: canUpload ? uploadFromPicker : undefined };
}
