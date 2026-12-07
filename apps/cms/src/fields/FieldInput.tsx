// Renders one form control per FieldType (docs/COLLECTIONS_PLAN.md §4
// phase 5), built on the shared UI kit in src/components/ui/. Collection
// forms, site settings and the page editor's block forms use it. Scalar
// fields and single relationships are plain named inputs, so they work
// without JavaScript. Array, blocks, many-relationship and upload fields
// are the field editor's client controls (src/fields/editor/,
// docs/ADMIN_UI_PLAN.md §4), which submit the same form values.
// Relationship and upload choices come from editorOptions
// (src/collections/options.ts).

import { blockConfigs } from "@/components/blocks/configs";
import { Checkbox, CheckboxField } from "@/components/ui/checkbox";
import {
  Description,
  Field as FormField,
  Label,
} from "@/components/ui/fieldset";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EditorField } from "./editor/FieldEditor";
import { fieldDescription, optionLabel } from "./editor/labels";
import { LengthCounter } from "./editor/LengthCounter";
import { SlugInput } from "./editor/SlugInput";
import type {
  BlockChoices,
  EditorContext,
  EditorOptions,
  UploadAction,
} from "./editor/types";
import { fieldLabel } from "./label";
import type { Field } from "./types";

function toDateInputValue(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

const noOptions: EditorOptions = { relationships: {}, media: [] };

/** Every registered block, as the blocks control lists them. */
export const allBlockChoices: BlockChoices = Object.fromEntries(
  Object.entries(blockConfigs).map(([key, block]) => [
    key,
    {
      name: block.name,
      ...(block.description && { description: block.description }),
      fields: block.fields,
    },
  ]),
);

export function FieldInput({
  field,
  defaultValue,
  disabled = false,
  options = noOptions,
  blocks = allBlockChoices,
  upload,
  slugFrom,
  pageBlocks = false,
}: {
  field: Field;
  defaultValue?: unknown;
  disabled?: boolean;
  /** Relationship and upload choices (src/collections/options.ts). */
  options?: EditorOptions;
  /** The blocks a blocks field can add; every registered one by default. */
  blocks?: BlockChoices;
  /** Uploads from the image picker; absent without media:upload. */
  upload?: UploadAction;
  /** For the slug field: the name of the field the slug follows. */
  slugFrom?: string;
  /** For a page's own blocks field: keep row ids, allow hiding. */
  pageBlocks?: boolean;
}) {
  if (
    field.type === "array" ||
    field.type === "blocks" ||
    field.type === "upload" ||
    (field.type === "relationship" && field.many)
  ) {
    const ctx: EditorContext = {
      options,
      blocks,
      upload,
      disabled,
      pageBlocks,
    };
    return <EditorField field={field} defaultValue={defaultValue} ctx={ctx} />;
  }

  const label = fieldLabel(field);
  const description = fieldDescription(field);
  const descriptionId = description ? `${field.name}-description` : undefined;
  const help = description && (
    <Description id={descriptionId} className="text-xs">
      {description}
    </Description>
  );

  if (field.type === "boolean") {
    return (
      <FormField>
        <CheckboxField>
          <Checkbox
            name={field.name}
            defaultChecked={defaultValue === true}
            disabled={disabled}
            aria-describedby={descriptionId}
          />
          {label}
        </CheckboxField>
        {help}
      </FormField>
    );
  }

  return (
    <FormField>
      <Label htmlFor={field.name}>
        {label}
        {/* `required` on the control already tells assistive tech. */}
        {field.required && (
          <span aria-hidden="true" className="text-danger">
            {" "}
            *
          </span>
        )}
      </Label>
      {field.type === "text" && slugFrom ? (
        <SlugInput
          id={field.name}
          name={field.name}
          follow={slugFrom}
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
          disabled={disabled}
          placeholder={field.admin?.placeholder}
          describedBy={descriptionId}
        />
      ) : (
        <FieldControl
          field={field}
          defaultValue={defaultValue}
          disabled={disabled}
          describedBy={descriptionId}
          options={options}
        />
      )}
      {(field.type === "text" || field.type === "textarea") &&
        field.admin?.recommendedLength && (
          <LengthCounter
            target={field.name}
            max={field.admin.recommendedLength}
          />
        )}
      {help}
    </FormField>
  );
}

function FieldControl({
  field,
  defaultValue,
  disabled,
  describedBy,
  options,
}: {
  field: Exclude<Field, { type: "boolean" | "upload" | "array" | "blocks" }>;
  defaultValue: unknown;
  disabled: boolean;
  describedBy?: string;
  options: EditorOptions;
}) {
  const common = {
    id: field.name,
    name: field.name,
    disabled,
    "aria-describedby": describedBy,
  };
  switch (field.type) {
    case "text":
      return (
        <Input
          {...common}
          type="text"
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
          placeholder={field.admin?.placeholder}
        />
      );
    case "textarea":
    case "richText":
      return (
        <Textarea
          {...common}
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
          placeholder={field.admin?.placeholder}
          rows={field.type === "richText" ? 8 : 3}
        />
      );
    case "number":
      return (
        <Input
          {...common}
          type="number"
          defaultValue={typeof defaultValue === "number" ? defaultValue : ""}
          required={field.required}
          min={field.min}
          max={field.max}
          placeholder={field.admin?.placeholder}
        />
      );
    case "date":
      return (
        <Input
          {...common}
          type="date"
          defaultValue={toDateInputValue(defaultValue)}
          required={field.required}
        />
      );
    case "select":
      if (field.many) {
        return (
          <Select
            {...common}
            multiple
            defaultValue={
              Array.isArray(defaultValue) ? (defaultValue as string[]) : []
            }
          >
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        );
      }
      return (
        <Select
          {...common}
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
        >
          <option value="" disabled>
            Select…
          </option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      );
    case "relationship": {
      // docs/RELATIONSHIPS_PLAN.md §4. A stored id with no document
      // stays selected as "Missing", so saving the form unchanged
      // reports it instead of quietly dropping it. (`many` is a client
      // control: see FieldInput.)
      const choices = options.relationships[field.to] ?? [];
      const stored = typeof defaultValue === "string" ? defaultValue : "";
      const missing =
        stored !== "" && !choices.some((option) => option.id === stored);
      return (
        <Select {...common} defaultValue={stored} required={field.required}>
          {field.required ? (
            <option value="" disabled>
              Select…
            </option>
          ) : (
            <option value="">None</option>
          )}
          {choices.map((option) => (
            <option key={option.id} value={option.id}>
              {optionLabel(option)}
            </option>
          ))}
          {missing && (
            <option value={stored}>Missing (&quot;{stored}&quot;)</option>
          )}
        </Select>
      );
    }
    default: {
      const _exhaustive: never = field;
      throw new Error(`Unhandled field type: ${(_exhaustive as Field).type}`);
    }
  }
}
