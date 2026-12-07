// Field config → Zod validator generator (docs/COLLECTIONS_PLAN.md §3,
// shared with blocks per docs/TYPED_CONFIG_PLAN.md). Postgres
// doesn't enforce anything about the shape of Document.data — every write
// goes through the schema built here from the collection's field config
// instead of a hand-written validator per collection.
//
// `unique` is not checked here — it needs a DB lookup against existing
// Documents, done at write time (phase 4), not structural validation.

import { z } from "zod";
import { URL_FORMATS } from "@/lib/url-safety";
import {
  blockConfigs,
  isBlockKey,
  type BlockConfig,
} from "@/components/blocks/configs";
import type { Field } from "./types";

export type FieldsToZodOptions = {
  /**
   * Reject keys the fields don't declare, at every level (blocks, per
   * docs/TYPED_CONFIG_PLAN.md). Off by default: collections strip them.
   */
  closed?: boolean;
  /**
   * A draft (docs/ADMIN_UI_PLAN.md §5): `required` is relaxed at every
   * depth, including blocks' data; every other rule still applies.
   */
  draft?: boolean;
};

function fieldToZod(field: Field, options: FieldsToZodOptions): z.ZodTypeAny {
  let schema: z.ZodTypeAny;
  const required = field.required === true && !options.draft;

  switch (field.type) {
    case "text":
    case "textarea":
    case "richText": {
      let str = z.string();
      if (field.minLength !== undefined) str = str.min(field.minLength);
      if (field.maxLength !== undefined) str = str.max(field.maxLength);
      if (required && field.minLength === undefined) str = str.min(1);
      const format = field.format && URL_FORMATS[field.format];
      schema = format
        ? str.refine(format.validate, { message: format.message })
        : str;
      break;
    }
    case "number": {
      let num = z.number();
      if (field.min !== undefined) num = num.min(field.min);
      if (field.max !== undefined) num = num.max(field.max);
      schema = num;
      break;
    }
    case "boolean":
      schema = z.boolean();
      break;
    case "date":
      schema = z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
        message: "Invalid date",
      });
      break;
    case "select": {
      const values = field.options.map((o) => o.value);
      const option = z.string().refine((v) => values.includes(v), {
        message: `Must be one of: ${values.join(", ")}`,
      });
      schema = field.many ? z.array(option) : option;
      break;
    }
    case "relationship": {
      const id = z.string();
      schema = field.many ? z.array(id) : id;
      break;
    }
    case "upload":
      schema = z.string(); // a Media row's id
      break;
    case "array":
      schema = z.array(fieldsToZod(field.fields, options));
      break;
    case "blocks": {
      const allow = field.allow;
      const component = allow
        ? z.string().refine((v) => allow.includes(v), {
            message: `Component must be one of: ${allow.join(", ")}`,
          })
        : z.string();
      // Each item's data against its block's config, reported at the
      // item's path (TYPED_CONFIG_PLAN §3; this was a separate async pass
      // over the database's schemas before).
      const item = z
        .object({ component, data: z.unknown() })
        .superRefine(({ component: key, data }, ctx) => {
          if (allow && !allow.includes(key)) return; // reported above
          if (!isBlockKey(key)) {
            ctx.addIssue({
              code: "custom",
              message: `Unknown component "${key}"`,
            });
            return;
          }
          const result = validateBlockData(blockConfigs[key], data, {
            draft: options.draft,
          });
          if (!result.ok) {
            ctx.addIssue({
              code: "custom",
              message: `Invalid data for "${key}": ${result.message}`,
            });
          }
        });
      schema = z.array(item);
      break;
    }
    default: {
      const _exhaustive: never = field;
      throw new Error(`Unhandled field type: ${(_exhaustive as Field).type}`);
    }
  }

  return required ? schema : schema.optional();
}

export function fieldsToZod(
  fields: readonly Field[],
  options: FieldsToZodOptions = {},
) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    shape[field.name] = fieldToZod(field, options);
  }
  return options.closed ? z.strictObject(shape) : z.object(shape);
}

// --- Block data (docs/BLOCK_VALIDATION_PLAN.md, TYPED_CONFIG_PLAN §3) ---
// Block data is spread straight into a component's props, so it's
// checked closed (undeclared props are rejected) and size-capped. Errors
// keep the `path: message` wording editors have seen since block
// validation shipped with Ajv.

export const MAX_BLOCK_DATA_BYTES = 64 * 1024;

export type BlockValidationResult =
  { ok: true } | { ok: false; message: string };

// Building a schema walks the config; blocks are fixed at build time.
const blockSchemas = new Map<string, z.ZodType>();

function blockSchema(config: BlockConfig, draft: boolean): z.ZodType {
  const cacheKey = `${config.key}:${draft ? "draft" : "full"}`;
  let schema = blockSchemas.get(cacheKey);
  if (!schema) {
    schema = fieldsToZod(config.fields, { closed: true, draft });
    blockSchemas.set(cacheKey, schema);
  }
  return schema;
}

function join(path: readonly PropertyKey[]): string {
  return path.map(String).join(".");
}

/** Whether `path` names a key that is absent from its parent object. */
function isMissing(data: unknown, path: readonly PropertyKey[]): boolean {
  let parent: unknown = data;
  for (const key of path.slice(0, -1)) {
    if (typeof parent !== "object" || parent === null) return false;
    parent = (parent as Record<PropertyKey, unknown>)[key];
  }
  return (
    typeof parent === "object" &&
    parent !== null &&
    !Object.hasOwn(parent, path[path.length - 1])
  );
}

function describeIssue(issue: z.core.$ZodIssue, data: unknown): string[] {
  const at = join(issue.path) || "(root)";
  switch (issue.code) {
    case "unrecognized_keys":
      return issue.keys.map(
        (key) => `${join([...issue.path, key])}: is not an allowed property`,
      );
    case "invalid_type":
      if (issue.path.length > 0 && isMissing(data, issue.path)) {
        const parent = join(issue.path.slice(0, -1)) || "(root)";
        const name = String(issue.path[issue.path.length - 1]);
        return [`${parent}: must have required property '${name}'`];
      }
      return [`${at}: must be ${issue.expected}`];
    case "too_small":
      if (issue.origin === "string") {
        return [`${at}: must NOT have fewer than ${issue.minimum} characters`];
      }
      return [`${at}: ${issue.message}`];
    default:
      return [`${at}: ${issue.message}`];
  }
}

/** Checks size, then `data` against the block's fields, closed. */
export function validateBlockData(
  config: BlockConfig,
  data: unknown,
  { draft = false }: { draft?: boolean } = {},
): BlockValidationResult {
  const bytes = Buffer.byteLength(JSON.stringify(data) ?? "");
  if (bytes > MAX_BLOCK_DATA_BYTES) {
    return {
      ok: false,
      message: `Block data is too large (max ${MAX_BLOCK_DATA_BYTES / 1024} KB)`,
    };
  }

  const result = blockSchema(config, draft).safeParse(data);
  if (result.success) return { ok: true };

  const message = result.error.issues
    .flatMap((issue) => describeIssue(issue, data))
    .sort()
    .join("; ");
  return { ok: false, message };
}
