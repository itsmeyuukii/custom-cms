// A collection's write validator, built from its field config by the
// shared generator in src/fields/validation.ts.

import { fieldsToZod } from "@/fields/validation";
import type { CollectionConfig } from "./types";

/** Builds the Zod schema that every write to a collection's Documents validates against. */
export function collectionToZod(config: CollectionConfig) {
  return fieldsToZod(config.fields);
}
