// The field editor's values (docs/ADMIN_UI_PLAN.md §4). The editor keeps
// typed values while you edit, and submits them cleaned the way
// parseFormData (../formData.ts) cleans a plain form, so the server
// validates the same shape either way. Pure: no React.

import type { Field } from "../types";

/** The fields of each block a blocks field can hold, by key. */
export type BlockFields = Readonly<
  Record<string, { readonly fields: readonly Field[] }>
>;

type Data = Record<string, unknown>;

function isRecord(value: unknown): value is Data {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** One field's value, cleaned; undefined means "leave it out". */
export function cleanValue(
  field: Field,
  value: unknown,
  blocks: BlockFields,
): unknown {
  switch (field.type) {
    case "text":
    case "textarea":
    case "richText":
    case "date":
    case "upload":
      return cleanString(value);
    case "number": {
      if (typeof value === "number") return value;
      const text = cleanString(value);
      return text === undefined ? undefined : Number(text);
    }
    case "boolean":
      return typeof value === "boolean" ? value : undefined;
    case "select":
    case "relationship": {
      if (field.many) {
        const values = (Array.isArray(value) ? value : [])
          .map(cleanString)
          .filter((v): v is string => v !== undefined);
        return values.length === 0 ? undefined : values;
      }
      return cleanString(value);
    }
    case "array": {
      const rows = (Array.isArray(value) ? value : [])
        .map((row) => cleanData(field.fields, isRecord(row) ? row : {}, blocks))
        .filter((row) => Object.keys(row).length > 0);
      return rows.length === 0 ? undefined : rows;
    }
    case "blocks": {
      const items = (Array.isArray(value) ? value : []).flatMap((item) => {
        if (!isRecord(item) || typeof item.component !== "string") return [];
        const block = Object.hasOwn(blocks, item.component)
          ? blocks[item.component]
          : undefined;
        const data = isRecord(item.data) ? item.data : {};
        return [
          {
            component: item.component,
            // An unknown block keeps its data as is: validation reports it.
            data: block ? cleanData(block.fields, data, blocks) : data,
          },
        ];
      });
      return items.length === 0 ? undefined : items;
    }
    default: {
      const _exhaustive: never = field;
      throw new Error(`Unhandled field type: ${(_exhaustive as Field).type}`);
    }
  }
}

/** Data with each declared field cleaned; other keys are dropped. */
export function cleanData(
  fields: readonly Field[],
  data: Data,
  blocks: BlockFields,
): Data {
  const out: Data = {};
  for (const field of fields) {
    const value = cleanValue(field, data[field.name], blocks);
    if (value !== undefined) out[field.name] = value;
  }
  return out;
}

/** A row's heading: its first non-empty text value, else `fallback`. */
export function rowLabel(
  fields: readonly Field[],
  row: Data,
  fallback: string,
): string {
  for (const field of fields) {
    if (field.type !== "text") continue;
    const value = cleanString(row[field.name]);
    if (value !== undefined) return value;
  }
  return fallback;
}

/** A copy of `list` with the item at `from` moved to `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
