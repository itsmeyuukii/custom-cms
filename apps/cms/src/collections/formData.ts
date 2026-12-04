// A collection's admin form → the plain object createDocument and
// updateDocument validate. The parsing is shared with block forms
// (src/fields/formData.ts).

import { parseFormData } from "@/fields/formData";
import type { CollectionConfig } from "./types";

export function parseDocumentFormData(
  config: CollectionConfig,
  formData: FormData,
): Record<string, unknown> {
  return parseFormData(config.fields, formData);
}
