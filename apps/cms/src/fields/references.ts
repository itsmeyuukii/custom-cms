// The ids a piece of data references through its relationship fields
// (docs/RELATIONSHIPS_PLAN.md §2) and upload fields
// (docs/UPLOAD_REFERENCES_PLAN.md §1), at any depth: array items, and blocks
// items' data through their block's config. Paths use the same
// `a.0.b` form as validation messages. Values of the wrong shape are
// skipped: validation reports those.

import { blockConfigs } from "@/components/blocks/configs";
import type { Field } from "./types";

/** What a reference points at: a collection's document, or a Media row. */
export type ReferenceTarget =
  { kind: "document"; collection: string } | { kind: "media" };

export type Reference = { target: ReferenceTarget; id: string; path: string };

/** The target a field references, if it is a reference field. */
function fieldTarget(field: Field): ReferenceTarget | undefined {
  if (field.type === "relationship") {
    return { kind: "document", collection: field.to };
  }
  if (field.type === "upload") return { kind: "media" };
  return undefined;
}

function sameTarget(a: ReferenceTarget, b: ReferenceTarget): boolean {
  return a.kind === "media"
    ? b.kind === "media"
    : b.kind === "document" && a.collection === b.collection;
}

/** The fields of each block, by key: all a walk over blocks needs. */
type Blocks = Readonly<Record<string, { readonly fields: readonly Field[] }>>;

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

    const target = fieldTarget(field);
    if (target) {
      if (field.type === "relationship" && field.many) {
        if (!Array.isArray(value)) continue;
        value.forEach((id, i) => {
          if (typeof id === "string") {
            out.push({ target, id, path: `${path}.${i}` });
          }
        });
      } else if (typeof value === "string") {
        out.push({ target, id: value, path });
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

// --- Where references can be (docs/RELATIONSHIPS_PLAN.md §3) ---
// The reverse of collectReferences: from the fields alone, every place a
// reference to one target can sit, so "who uses document X" is one
// JSONB containment query (`data @> pattern`) per place, at any depth.

export type PathSegment =
  | { key: string } // an object key
  | { item: true } // any item of an array field
  | { block: string }; // any item of a blocks field that is this block

export type ReferencePath = { many: boolean; path: PathSegment[] };

function paths(
  fields: readonly Field[],
  to: ReferenceTarget,
  blocks: Blocks,
  prefix: PathSegment[],
  out: ReferencePath[],
) {
  for (const field of fields) {
    const here = [...prefix, { key: field.name }];
    const target = fieldTarget(field);
    if (target && sameTarget(target, to)) {
      const many = field.type === "relationship" && field.many === true;
      out.push({ many, path: here });
    } else if (field.type === "array") {
      paths(field.fields, to, blocks, [...here, { item: true }], out);
    } else if (field.type === "blocks") {
      for (const [key, block] of Object.entries(blocks)) {
        if (field.allow && !field.allow.includes(key)) continue;
        paths(block.fields, to, blocks, [...here, { block: key }], out);
      }
    }
  }
}

/** Every place in data shaped by `fields` that can reference `to`. */
export function referencePaths(
  fields: readonly Field[],
  to: ReferenceTarget,
  blocks: Blocks = blockConfigs,
): ReferencePath[] {
  const out: ReferencePath[] = [];
  paths(fields, to, blocks, [], out);
  return out;
}

/** The JSON that data referencing `id` at `path` contains (for `@>`). */
export function containmentPattern(
  { many, path }: ReferencePath,
  id: string,
): unknown {
  let value: unknown = many ? [id] : id;
  for (let i = path.length - 1; i >= 0; i--) {
    const segment = path[i];
    if ("key" in segment) value = { [segment.key]: value };
    else if ("item" in segment) value = [value];
    else value = [{ component: segment.block, data: value }];
  }
  return value;
}
