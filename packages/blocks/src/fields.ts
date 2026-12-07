// Field config shape (docs/COLLECTIONS_PLAN.md §2), shared by collections
// and, from docs/TYPED_CONFIG_PLAN.md phase 2, blocks. Arrays are
// readonly so `const` inference (defineCollection) keeps literal configs.
// Lives in this package so block libraries can declare fields without the
// CMS (docs/BLOCK_LIBRARIES_PLAN.md §1); apps/cms/src/fields/types.ts
// re-exports it.

import type { UrlFormat } from "./url-safety";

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
  /**
   * How the admin shows the field (docs/ADMIN_UI_PLAN.md §3). Optional,
   * and only the form uses it: stored data and validation don't change.
   */
  admin?: AdminHints;
}

export interface AdminHints {
  /** Help text under the input. */
  description?: string;
  placeholder?: string;
  /** In the edit view's right-hand column, not the main form. */
  position?: "sidebar";
  /** Which tab of the edit view; default "Content". */
  tab?: string;
  /**
   * A text field's length search results show (docs/SEO_PLAN.md §4): the
   * form counts characters against it. A hint, never enforced.
   */
  recommendedLength?: number;
  /** Half width: two such fields sit side by side. */
  width?: "half";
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
