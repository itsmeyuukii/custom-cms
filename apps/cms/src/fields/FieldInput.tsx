// Renders one form control per FieldType (docs/COLLECTIONS_PLAN.md §4
// phase 5), built on the shared UI kit in src/components/ui/. Collection
// forms and, since docs/TYPED_CONFIG_PLAN.md phase 5, the page editor's
// block forms use it. `array`/`blocks` render as JSON textareas rather
// than a dynamic add/remove UI, until a real editor exists for either.
// Relationships are selects of the target documents, whose options the
// page loads (src/collections/options.ts, docs/RELATIONSHIPS_PLAN.md §4).

import type {
  Field,
  MediaOption,
  RelationshipOption,
  UploadField,
} from "./types";
import { fieldLabel } from "./label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Checkbox, CheckboxField } from "@/components/ui/checkbox";
import { Field as FormField, Label } from "@/components/ui/fieldset";
import { TextLink } from "@/components/ui/text";

function toDateInputValue(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

const monoClass = "font-mono text-xs";

const statusSuffix = {
  DRAFT: " (Draft)",
  PUBLISHED: "",
  ARCHIVED: " (Archived)",
} as const;

function optionLabel(option: RelationshipOption): string {
  return option.title + statusSuffix[option.status];
}

export function FieldInput({
  field,
  defaultValue,
  disabled = false,
  options = [],
  media = [],
}: {
  field: Field;
  defaultValue?: unknown;
  disabled?: boolean;
  /** A relationship field's choices (src/collections/options.ts). */
  options?: readonly RelationshipOption[];
  /** The images an upload field offers (src/collections/options.ts). */
  media?: readonly MediaOption[];
}) {
  const label = fieldLabel(field);

  if (field.type === "upload") {
    return (
      <MediaPicker
        field={field}
        label={label}
        defaultValue={defaultValue}
        disabled={disabled}
        media={media}
      />
    );
  }

  if (field.type === "boolean") {
    return (
      <CheckboxField>
        <Checkbox
          name={field.name}
          defaultChecked={defaultValue === true}
          disabled={disabled}
        />
        {label}
      </CheckboxField>
    );
  }

  return (
    <FormField>
      <Label htmlFor={field.name}>
        {label}
        {/* `required` on the control already tells assistive tech. */}
        {field.required && (
          <span aria-hidden="true" className="text-red-500">
            {" "}
            *
          </span>
        )}
      </Label>
      <FieldControl
        field={field}
        defaultValue={defaultValue}
        disabled={disabled}
        options={options}
      />
    </FormField>
  );
}

function FieldControl({
  field,
  defaultValue,
  disabled,
  options,
}: {
  field: Exclude<Field, { type: "boolean" | "upload" }>;
  defaultValue: unknown;
  disabled: boolean;
  options: readonly RelationshipOption[];
}) {
  switch (field.type) {
    case "text":
      return (
        <Input
          id={field.name}
          type="text"
          name={field.name}
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
          disabled={disabled}
        />
      );
    case "textarea":
    case "richText":
      return (
        <Textarea
          id={field.name}
          name={field.name}
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
          disabled={disabled}
          rows={field.type === "richText" ? 8 : 3}
        />
      );
    case "number":
      return (
        <Input
          id={field.name}
          type="number"
          name={field.name}
          defaultValue={typeof defaultValue === "number" ? defaultValue : ""}
          required={field.required}
          disabled={disabled}
          min={field.min}
          max={field.max}
        />
      );
    case "date":
      return (
        <Input
          id={field.name}
          type="date"
          name={field.name}
          defaultValue={toDateInputValue(defaultValue)}
          required={field.required}
          disabled={disabled}
        />
      );
    case "select":
      if (field.many) {
        return (
          <Select
            id={field.name}
            name={field.name}
            multiple
            defaultValue={
              Array.isArray(defaultValue) ? (defaultValue as string[]) : []
            }
            disabled={disabled}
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
          id={field.name}
          name={field.name}
          defaultValue={typeof defaultValue === "string" ? defaultValue : ""}
          required={field.required}
          disabled={disabled}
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
      // reports it instead of quietly dropping it.
      const stored = (
        Array.isArray(defaultValue) ? defaultValue : [defaultValue]
      ).filter((id): id is string => typeof id === "string");
      const known = new Set(options.map((option) => option.id));
      const choices = [
        ...options.map((option) => (
          <option key={option.id} value={option.id}>
            {optionLabel(option)}
          </option>
        )),
        ...stored
          .filter((id) => !known.has(id))
          .map((id) => (
            <option key={id} value={id}>
              Missing (&quot;{id}&quot;)
            </option>
          )),
      ];
      if (field.many) {
        return (
          <Select
            id={field.name}
            name={field.name}
            multiple
            defaultValue={stored}
            disabled={disabled}
          >
            {choices}
          </Select>
        );
      }
      return (
        <Select
          id={field.name}
          name={field.name}
          defaultValue={stored[0] ?? ""}
          required={field.required}
          disabled={disabled}
        >
          {field.required ? (
            <option value="" disabled>
              Select…
            </option>
          ) : (
            <option value="">None</option>
          )}
          {choices}
        </Select>
      );
    }
    case "array":
    case "blocks":
      return (
        <Textarea
          id={field.name}
          name={field.name}
          defaultValue={
            defaultValue !== undefined
              ? JSON.stringify(defaultValue, null, 2)
              : ""
          }
          placeholder={
            field.type === "array"
              ? "[]"
              : '[{ "component": "hero", "data": {} }]'
          }
          disabled={disabled}
          rows={6}
          className={monoClass}
        />
      );
    default: {
      const _exhaustive: never = field;
      throw new Error(`Unhandled field type: ${(_exhaustive as Field).type}`);
    }
  }
}

/**
 * An upload field as a grid of thumbnails (docs/UPLOAD_REFERENCES_PLAN.md
 * §4): one radio per image, named by its filename (the thumbnail is
 * decoration), "None" first unless the field is required. A stored id
 * with no image stays as a checked "Missing" choice, so saving the form
 * unchanged reports it instead of quietly dropping it. Plain radios, so
 * it needs no client JavaScript and submits one value, like a text box.
 */
function MediaPicker({
  field,
  label,
  defaultValue,
  disabled,
  media,
}: {
  field: UploadField;
  label: string;
  defaultValue: unknown;
  disabled: boolean;
  media: readonly MediaOption[];
}) {
  const stored = typeof defaultValue === "string" ? defaultValue : "";
  const missing =
    stored !== "" && !media.some((image) => image.id === stored)
      ? stored
      : null;
  const choiceClass =
    "relative flex cursor-pointer flex-col gap-1 rounded-lg p-2 text-xs text-zinc-700 ring-1 ring-zinc-200 has-[:checked]:ring-2 has-[:checked]:ring-indigo-500 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo-500 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";
  const radio = (value: string) => ({
    type: "radio" as const,
    name: field.name,
    value,
    defaultChecked: stored === value,
    required: field.required,
    disabled,
    // Transparent over the whole tile: clicking anywhere picks it.
    className:
      "absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed",
  });

  return (
    <fieldset>
      <legend className="text-sm font-medium text-zinc-900">
        {label}
        {field.required && (
          <span aria-hidden="true" className="text-red-500">
            {" "}
            *
          </span>
        )}
      </legend>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {!field.required && (
          <label className={choiceClass}>
            <input {...radio("")} />
            <span className="flex h-16 items-center justify-center rounded-md bg-zinc-100 text-zinc-500">
              None
            </span>
          </label>
        )}
        {media.map((image) => (
          <label key={image.id} className={choiceClass}>
            <input {...radio(image.id)} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt=""
              className="h-16 w-full rounded-md object-cover"
            />
            <span className="truncate">{image.filename}</span>
          </label>
        ))}
        {missing !== null && (
          <label className={choiceClass}>
            <input {...radio(missing)} />
            <span className="flex h-16 items-center justify-center rounded-md bg-red-50 text-red-700">
              Missing (&quot;{missing}&quot;)
            </span>
          </label>
        )}
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        Upload images on the <TextLink href="/admin/media">Media page</TextLink>{" "}
        (unsaved changes here are lost).
      </p>
    </fieldset>
  );
}
