// Field config shape (docs/COLLECTIONS_PLAN.md §2), shared by collections
// and, from docs/TYPED_CONFIG_PLAN.md phase 2, blocks. Arrays are
// readonly so `const` inference (defineCollection) keeps literal configs.

import type { ContentStatus } from "@prisma/client";
import type { UrlFormat } from "@/lib/url-safety";

export type FieldType =
  | "text"
  | "textarea"
  | "richText"
  | "number"
  | "boolean"
  | "date"
  | "select"
  | "relationship"
  | "upload"
  | "array"
  | "blocks"; // reuses the existing Component/Block registry

export interface BaseField {
  name: string; // key inside Document.data
  label?: string; // defaults to a title-cased `name`
  required?: boolean;
  unique?: boolean; // enforced in app code (e.g. slug fields)
}

export interface TextField extends BaseField {
  type: "text" | "textarea" | "richText";
  minLength?: number;
  maxLength?: number;
  // Checked with src/lib/url-safety.ts (docs/URL_SAFETY_PLAN.md).
  format?: UrlFormat;
}

export interface NumberField extends BaseField {
  type: "number";
  min?: number;
  max?: number;
}

export interface BooleanField extends BaseField {
  type: "boolean";
}

export interface DateField extends BaseField {
  type: "date";
}

export interface SelectField extends BaseField {
  type: "select";
  options: readonly { label: string; value: string }[];
  many?: boolean;
}

export interface RelationshipField extends BaseField {
  type: "relationship";
  to: string; // another collection's slug
  many?: boolean;
}

export interface UploadField extends BaseField {
  type: "upload"; // references an existing Media row by id
}

export interface ArrayField extends BaseField {
  type: "array";
  fields: readonly Field[]; // repeatable group of sub-fields
}

export interface BlocksField extends BaseField {
  type: "blocks";
  allow?: readonly string[]; // Component keys allowed here; omit = allow any registered component
}

export type Field =
  | TextField
  | NumberField
  | BooleanField
  | DateField
  | SelectField
  | RelationshipField
  | UploadField
  | ArrayField
  | BlocksField;

/** One choice in a relationship picker (docs/RELATIONSHIPS_PLAN.md §4). */
export interface RelationshipOption {
  id: string;
  title: string;
  status: ContentStatus;
}

/** One image in an upload picker (docs/UPLOAD_REFERENCES_PLAN.md §4). */
export interface MediaOption {
  id: string;
  url: string;
  filename: string;
  alt: string | null;
}
