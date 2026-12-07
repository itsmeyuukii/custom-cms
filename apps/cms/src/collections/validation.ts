// A collection's write validator, built from its field config by the
// shared generator in src/fields/validation.ts.

import { fieldsToZod } from "@/fields/validation";
import type { CollectionConfig } from "./types";

/** Builds the Zod schema that every write to a collection's Documents validates against. */
export function collectionToZod(
  config: CollectionConfig,
  { draft = false }: { draft?: boolean } = {},
) {
  return fieldsToZod(config.fields, { draft });
}

export type DocumentValidationResult =
  { ok: true; data: Record<string, unknown> } | { ok: false; message: string };

/**
 * Checks `data` against the collection's fields. The message lists every
 * problem as `path: message`, joined with "; ". Used by writes
 * (src/collections/actions.ts) and the stored-content check.
 */
export function validateDocumentData(
  config: CollectionConfig,
  data: unknown,
  /** A draft: `required` relaxed (docs/ADMIN_UI_PLAN.md §5). */
  options: { draft?: boolean } = {},
): DocumentValidationResult {
  const result = collectionToZod(config, options).safeParse(data);
  if (result.success) return { ok: true, data: result.data };
  const message = result.error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  return { ok: false, message };
}
