import type { Field } from "./types";

/** The label a field's form control shows: its `label`, or its name in title case. */
export function fieldLabel(field: Field): string {
  return (
    field.label ??
    field.name
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[-_]/g, " ")
      .replace(/^./, (c) => c.toUpperCase())
  );
}
