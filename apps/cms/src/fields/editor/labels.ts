// Names the pickers show, shared by the server and client controls.

import type { Field, RelationshipOption } from "../types";

const statusSuffix = {
  DRAFT: " (Draft)",
  PUBLISHED: "",
  ARCHIVED: " (Archived)",
} as const;

/** A relationship choice: its title, marked when it isn't published. */
export function optionLabel(option: RelationshipOption): string {
  return option.title + statusSuffix[option.status];
}

/** A stored id whose target is gone; kept, so saving reports it. */
export function missingLabel(id: string): string {
  return `Missing ("${id}")`;
}

const formatHints = {
  "link-url":
    "A page on this site (/about), a #section on this page, or a full https:// or mailto: link.",
  "image-url":
    "An image on this site (/images/x.png), or an uploaded image's URL.",
} as const;

/** The help under a field: its own description, else what its format allows. */
export function fieldDescription(field: Field): string | undefined {
  if (field.admin?.description) return field.admin.description;
  if (field.type === "text" && field.format) return formatHints[field.format];
  return undefined;
}
