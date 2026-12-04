// Block data validation (docs/BLOCK_VALIDATION_PLAN.md, SECURITY_REVIEW
// #3). Block data is spread straight into a component's props, so it's
// checked against the component's JSON Schema, treated as closed, before
// it's ever written. Shared by page blocks and collection `blocks` fields.

import Ajv, { type ErrorObject, type ValidateFunction } from "ajv";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import { isAllowedImageUrl, isSafeLinkUrl } from "@/lib/url-safety";

export const MAX_BLOCK_DATA_BYTES = 64 * 1024;

export type BlockValidationResult =
  { ok: true } | { ok: false; message: string };

// Strict mode rejects unknown keywords, so a typo in a component schema
// fails loudly instead of silently validating nothing.
const ajv = new Ajv({ allErrors: true, strict: true });

// URL props (docs/URL_SAFETY_PLAN.md): schemas opt in with `format`.
// Strict mode also makes an unknown format fail to compile.
const URL_FORMATS = {
  "image-url": {
    validate: isAllowedImageUrl,
    message:
      "must be a path on this site (/...) or a Vercel Blob URL from the Media library",
  },
  "link-url": {
    validate: isSafeLinkUrl,
    message:
      "must be a path on this site (/...), a #anchor, or an http, https or mailto URL",
  },
} as const;

for (const [name, { validate }] of Object.entries(URL_FORMATS)) {
  ajv.addFormat(name, { type: "string", validate });
}

// Compiling is the expensive part, and component schemas rarely change.
const compiled = new Map<string, ValidateFunction>();

type SchemaObject = Record<string, unknown>;

function isSchemaObject(value: unknown): value is SchemaObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Returns a copy where every object schema without its own
 * `additionalProperties` gets `additionalProperties: false`, so only
 * declared props get through. A schema can still opt out explicitly.
 */
export function closeSchema(schema: unknown): unknown {
  if (!isSchemaObject(schema)) return schema;

  const closed: SchemaObject = { ...schema };

  if (isSchemaObject(schema.properties)) {
    closed.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([name, sub]) => [
        name,
        closeSchema(sub),
      ]),
    );
  }
  if (schema.items !== undefined) {
    closed.items = Array.isArray(schema.items)
      ? schema.items.map(closeSchema)
      : closeSchema(schema.items);
  }
  for (const key of ["allOf", "anyOf", "oneOf"] as const) {
    const branches = schema[key];
    if (Array.isArray(branches)) closed[key] = branches.map(closeSchema);
  }

  const isObjectSchema =
    schema.type === "object" || isSchemaObject(schema.properties);
  if (isObjectSchema && !("additionalProperties" in schema)) {
    closed.additionalProperties = false;
  }

  return closed;
}

function validatorFor(schema: unknown): ValidateFunction {
  const key = JSON.stringify(schema);
  let validate = compiled.get(key);
  if (!validate) {
    validate = ajv.compile(closeSchema(schema) as SchemaObject);
    compiled.set(key, validate);
  }
  return validate;
}

/** `/cards/0/title` → `cards.0.title`, matching the collection errors. */
function describeError(error: ErrorObject): string {
  const path = error.instancePath.slice(1).replaceAll("/", ".");
  if (error.keyword === "additionalProperties") {
    const prop = String(error.params.additionalProperty);
    return `${path ? `${path}.` : ""}${prop}: is not an allowed property`;
  }
  if (error.keyword === "format") {
    const format = String(error.params.format);
    if (format in URL_FORMATS) {
      const { message } = URL_FORMATS[format as keyof typeof URL_FORMATS];
      return `${path || "(root)"}: ${message}`;
    }
  }
  return `${path || "(root)"}: ${error.message}`;
}

/** Checks size, then `data` against the (closed) component schema. */
export function validateBlockData(
  schema: unknown,
  data: unknown,
): BlockValidationResult {
  const bytes = Buffer.byteLength(JSON.stringify(data) ?? "");
  if (bytes > MAX_BLOCK_DATA_BYTES) {
    return {
      ok: false,
      message: `Block data is too large (max ${MAX_BLOCK_DATA_BYTES / 1024} KB)`,
    };
  }

  const validate = validatorFor(schema);
  if (validate(data)) return { ok: true };

  const message = (validate.errors ?? []).map(describeError).sort().join("; ");
  return { ok: false, message };
}

/**
 * Loads the component (by id or key) and validates `data` against its
 * schema. Throws a readable error on any failure, including an unknown
 * component, so server actions can call it right before writing.
 */
export async function assertValidBlock(
  component: { id: string } | { key: string },
  data: unknown,
): Promise<void> {
  const found = await prisma.component.findUnique({
    where: component,
    select: { key: true, schema: true },
  });
  if (!found) {
    const ref = "id" in component ? component.id : component.key;
    throw new UserError(`Unknown component "${ref}"`);
  }

  const result = validateBlockData(found.schema, data);
  if (!result.ok) {
    throw new UserError(`Invalid data for "${found.key}": ${result.message}`);
  }
}
