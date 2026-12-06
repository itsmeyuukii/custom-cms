// Replaces the references inside data with what they point at
// (docs/BLOCK_LIBRARIES_PLAN.md §5): the walk that
// src/sites/resolve.ts runs once it has loaded the targets. Same field
// walk as ./references.ts: array items, and blocks items through their
// block's config.

import { blockConfigs } from "@/components/blocks/configs";
import type { BlockConfig } from "@/components/blocks/define";
import type { Field } from "./types";

type Blocks = Readonly<Record<string, BlockConfig>>;
type Json = Record<string, unknown>;

export type Resolved = {
  document(collection: string, id: string): Json | undefined;
  media(id: string): Json | undefined;
};

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * `data` with each reference replaced: a missing single target becomes
 * null, a missing one in a list is dropped. Values of the wrong shape are
 * left as they are (validation reports those). With
 * `relationships: false`, only images are resolved.
 */
export function replaceReferences(
  fields: readonly Field[],
  data: unknown,
  resolved: Resolved,
  {
    relationships = true,
    blocks = blockConfigs,
  }: { relationships?: boolean; blocks?: Blocks } = {},
): unknown {
  if (!isRecord(data)) return data;
  const options = { relationships, blocks };
  const out: Json = { ...data };

  for (const field of fields) {
    const value = data[field.name];
    if (value === undefined) continue;

    if (field.type === "upload") {
      out[field.name] =
        typeof value === "string" ? (resolved.media(value) ?? null) : value;
    } else if (field.type === "relationship" && relationships) {
      const find = (id: unknown) =>
        typeof id === "string" ? resolved.document(field.to, id) : undefined;
      if (field.many) {
        if (Array.isArray(value)) {
          out[field.name] = value.flatMap((id) => find(id) ?? []);
        }
      } else if (typeof value === "string") {
        out[field.name] = find(value) ?? null;
      }
    } else if (field.type === "array" && Array.isArray(value)) {
      out[field.name] = value.map((item) =>
        replaceReferences(field.fields, item, resolved, options),
      );
    } else if (field.type === "blocks" && Array.isArray(value)) {
      out[field.name] = value.map((item) => {
        if (!isRecord(item) || typeof item.component !== "string") return item;
        if (!Object.hasOwn(blocks, item.component)) return item;
        return {
          ...item,
          data: replaceReferences(
            blocks[item.component].fields,
            item.data,
            resolved,
            options,
          ),
        };
      });
    }
  }
  return out;
}
