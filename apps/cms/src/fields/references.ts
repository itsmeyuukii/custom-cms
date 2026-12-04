// The ids a piece of data references through its relationship fields
// (docs/RELATIONSHIPS_PLAN.md §2), at any depth: array items, and blocks
// items' data through their block's config. Paths use the same
// `a.0.b` form as validation messages. Values of the wrong shape are
// skipped: validation reports those.

import { blockConfigs } from "@/components/blocks/configs";
import type { BlockConfig } from "@/components/blocks/define";
import type { Field } from "./types";

export type Reference = { to: string; id: string; path: string };

type Blocks = Readonly<Record<string, BlockConfig>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collect(
  fields: readonly Field[],
  data: unknown,
  blocks: Blocks,
  prefix: string,
  out: Reference[],
) {
  if (!isRecord(data)) return;

  for (const field of fields) {
    const value = data[field.name];
    const path = `${prefix}${field.name}`;

    if (field.type === "relationship") {
      if (field.many) {
        if (!Array.isArray(value)) continue;
        value.forEach((id, i) => {
          if (typeof id === "string") {
            out.push({ to: field.to, id, path: `${path}.${i}` });
          }
        });
      } else if (typeof value === "string") {
        out.push({ to: field.to, id: value, path });
      }
    } else if (field.type === "array" && Array.isArray(value)) {
      value.forEach((item, i) =>
        collect(field.fields, item, blocks, `${path}.${i}.`, out),
      );
    } else if (field.type === "blocks" && Array.isArray(value)) {
      value.forEach((item, i) => {
        if (!isRecord(item) || typeof item.component !== "string") return;
        if (!Object.hasOwn(blocks, item.component)) return;
        const block = blocks[item.component];
        collect(block.fields, item.data, blocks, `${path}.${i}.data.`, out);
      });
    }
  }
}

export function collectReferences(
  fields: readonly Field[],
  data: unknown,
  blocks: Blocks = blockConfigs,
): Reference[] {
  const out: Reference[] = [];
  collect(fields, data, blocks, "", out);
  return out;
}
