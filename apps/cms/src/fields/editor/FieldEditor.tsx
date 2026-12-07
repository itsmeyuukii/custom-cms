"use client";

// The field editor's client controls (docs/ADMIN_UI_PLAN.md §4): array
// rows and blocks as panels of forms, many-relationships as chips, and
// uploads as a thumbnail with a "Choose" dialog. A top-level EditorField
// keeps the typed value and submits it as hidden inputs in the shape
// parseFormData (../formData.ts) reads, so the Server Actions and their
// validation are unchanged. The client never decides what's valid.

import clsx from "clsx";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { Checkbox, CheckboxField } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { fieldLabel } from "../label";
import type {
  ArrayField,
  BlocksField,
  Field,
  MediaOption,
  RelationshipField,
} from "../types";
import type { EditorContext } from "./types";
import { fieldDescription, missingLabel, optionLabel } from "./labels";
import { cleanData, cleanValue, moveItem, rowLabel } from "./values";

type Data = Record<string, unknown>;

function isRecord(value: unknown): value is Data {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// --- The top level: state and hidden inputs ---

/** The field types EditorField handles; FieldInput renders the rest. */
export type EditorFieldType = "array" | "blocks" | "relationship" | "upload";

export function EditorField({
  field,
  defaultValue,
  ctx,
}: {
  field: Extract<Field, { type: EditorFieldType }>;
  defaultValue: unknown;
  ctx: EditorContext;
}) {
  const [value, setValue] = useState(defaultValue);
  // Bumped on reset, so rows (and their keys and open state) start over.
  const [generation, setGeneration] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  // A form reset (an "add" form after it saved) puts the stored value
  // back, as it does for the plain inputs beside this one.
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onReset = () => {
      setValue(defaultValue);
      setGeneration((g) => g + 1);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue]);

  return (
    <div ref={ref}>
      <HiddenValue field={field} value={value} ctx={ctx} />
      <FieldValueEditor
        key={generation}
        field={field}
        value={value}
        onChange={setValue}
        id={field.name}
        ctx={ctx}
      />
    </div>
  );
}

function HiddenValue({
  field,
  value,
  ctx,
}: {
  field: Extract<Field, { type: EditorFieldType }>;
  value: unknown;
  ctx: EditorContext;
}) {
  if (field.type === "relationship" && field.many) {
    const ids = Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string")
      : [];
    return ids.map((id) => (
      <input key={id} type="hidden" name={field.name} value={id} />
    ));
  }
  if (field.type === "relationship" || field.type === "upload") {
    return (
      <input
        type="hidden"
        name={field.name}
        value={typeof value === "string" ? value : ""}
      />
    );
  }
  if (field.type === "blocks" && ctx.pageBlocks) {
    // A page's blocks (docs/ADMIN_UI_PLAN.md §6): each keeps its row id
    // and hidden flag, and an empty list still submits (it removes all).
    const items = readBlockItems(value).map((item) => {
      const block = Object.hasOwn(ctx.blocks, item.component)
        ? ctx.blocks[item.component]
        : undefined;
      return {
        ...(item.id && { id: item.id }),
        component: item.component,
        data: block
          ? cleanData(block.fields, item.data, ctx.blocks)
          : item.data,
        hidden: item.hidden,
      };
    });
    return (
      <input type="hidden" name={field.name} value={JSON.stringify(items)} />
    );
  }
  const cleaned = cleanValue(field, value, ctx.blocks);
  return (
    <input
      type="hidden"
      name={field.name}
      value={cleaned === undefined ? "" : JSON.stringify(cleaned)}
    />
  );
}

// --- One field, controlled, at any depth ---

function FieldValueEditor({
  field,
  value,
  onChange,
  id,
  ctx,
}: {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
  /** Unique in the form: the field's path, e.g. `links.0.label`. */
  id: string;
  ctx: EditorContext;
}) {
  const label = fieldLabel(field);
  const description = fieldDescription(field);
  const descriptionId = description ? `${id}-description` : undefined;
  const required = field.required ? (
    <span aria-hidden="true" className="text-danger">
      {" "}
      *
    </span>
  ) : null;
  const help = description ? (
    <p id={descriptionId} className="mt-1 text-xs text-fg-muted">
      {description}
    </p>
  ) : null;

  switch (field.type) {
    case "array":
    case "blocks":
    case "upload":
      return (
        <fieldset aria-describedby={descriptionId}>
          <legend className="text-sm font-medium text-fg">
            {label}
            {required}
          </legend>
          {help}
          <div className="mt-2">
            {field.type === "array" ? (
              <ArrayControl
                field={field}
                label={label}
                value={value}
                onChange={onChange}
                id={id}
                ctx={ctx}
              />
            ) : field.type === "blocks" ? (
              <BlocksControl
                field={field}
                value={value}
                onChange={onChange}
                id={id}
                ctx={ctx}
              />
            ) : (
              <MediaControl value={value} onChange={onChange} ctx={ctx} />
            )}
          </div>
        </fieldset>
      );
    case "boolean":
      return (
        <div>
          <CheckboxField>
            <Checkbox
              id={id}
              checked={value === true}
              onChange={(event) => onChange(event.target.checked)}
              disabled={ctx.disabled}
              aria-describedby={descriptionId}
            />
            {label}
          </CheckboxField>
          {help}
        </div>
      );
    case "relationship":
      if (field.many) {
        return (
          <div>
            <span className="text-sm font-medium text-fg">
              {label}
              {required}
            </span>
            {help}
            <ManyRelationshipControl
              field={field}
              label={label}
              value={value}
              onChange={onChange}
              ctx={ctx}
            />
          </div>
        );
      }
    // A single relationship is a select, like the scalar fields.
    // falls through
    default:
      return (
        <div>
          <label htmlFor={id} className="text-sm font-medium text-fg">
            {label}
            {required}
          </label>
          <div className="mt-2">
            <ValueControl
              field={field}
              value={value}
              onChange={onChange}
              id={id}
              describedBy={descriptionId}
              ctx={ctx}
            />
          </div>
          {help}
        </div>
      );
  }
}

function text(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

/** The scalar fields and single relationships, controlled. */
function ValueControl({
  field,
  value,
  onChange,
  id,
  describedBy,
  ctx,
}: {
  field: Exclude<Field, { type: "array" | "blocks" | "upload" | "boolean" }>;
  value: unknown;
  onChange: (value: unknown) => void;
  id: string;
  describedBy?: string;
  ctx: EditorContext;
}) {
  const common = {
    id,
    disabled: ctx.disabled,
    "aria-describedby": describedBy,
  };
  const onText = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onChange(event.target.value);

  switch (field.type) {
    case "text":
      return (
        <Input
          {...common}
          type="text"
          value={text(value)}
          onChange={onText}
          placeholder={field.admin?.placeholder}
        />
      );
    case "textarea":
    case "richText":
      return (
        <Textarea
          {...common}
          value={text(value)}
          onChange={onText}
          placeholder={field.admin?.placeholder}
          rows={field.type === "richText" ? 8 : 3}
        />
      );
    case "number":
      return (
        <Input
          {...common}
          type="number"
          value={text(value)}
          onChange={onText}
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
          value={text(value).slice(0, 10)}
          onChange={onText}
        />
      );
    case "select":
      if (field.many) {
        return (
          <Select
            {...common}
            multiple
            value={Array.isArray(value) ? value.map(String) : []}
            onChange={(event) =>
              onChange(
                [...event.target.selectedOptions].map((option) => option.value),
              )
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
          value={text(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Select…</option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      );
    case "relationship": {
      const options = ctx.options.relationships[field.to] ?? [];
      const stored = text(value);
      const missing =
        stored !== "" && !options.some((option) => option.id === stored);
      return (
        <Select
          {...common}
          value={stored}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{field.required ? "Select…" : "None"}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {optionLabel(option)}
            </option>
          ))}
          {missing && <option value={stored}>{missingLabel(stored)}</option>}
        </Select>
      );
    }
    default: {
      const _exhaustive: never = field;
      throw new Error(`Unhandled field type: ${(_exhaustive as Field).type}`);
    }
  }
}

// --- Rows: array items and blocks ---

// Row keys only need to be unique within the page.
let lastRowKey = 0;
function newRowKey(): string {
  return `row-${++lastRowKey}`;
}

/** Stable keys for a list that can be reordered, kept beside it. */
function useRowKeys(length: number) {
  const [keys, setKeys] = useState(() => Array.from({ length }, newRowKey));
  // Rows that came from outside (never, today) get keys by position.
  const padded = Array.from({ length }, (_, i) => keys[i] ?? `row-at-${i}`);
  return {
    keys: padded,
    add: () => setKeys([...padded, newRowKey()]),
    insert: (at: number) =>
      setKeys([...padded.slice(0, at), newRowKey(), ...padded.slice(at)]),
    move: (from: number, to: number) => setKeys(moveItem(padded, from, to)),
    remove: (at: number) => setKeys(padded.filter((_, i) => i !== at)),
  };
}

const iconButton =
  "rounded-md px-2 py-1 text-xs text-fg-muted hover:bg-elevation-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40";

/** One row's panel: a header with its title and actions, then its form. */
function RowPanel({
  title,
  index,
  count,
  disabled,
  onMove,
  onDuplicate,
  onRemove,
  hidden,
  onToggleHidden,
  children,
}: {
  title: string;
  index: number;
  count: number;
  disabled: boolean;
  onMove: (to: number) => void;
  onDuplicate?: () => void;
  onRemove: () => void;
  /** Page blocks only: hidden from the site, kept in the admin. */
  hidden?: boolean;
  onToggleHidden?: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <li
      className={clsx(
        "rounded-lg ring-1",
        hidden ? "bg-elevation-1 ring-line opacity-75" : "bg-surface ring-line",
      )}
    >
      <div className="flex items-center gap-1 px-2 py-1.5">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${title}`}
          onClick={() => setOpen(!open)}
          className={iconButton}
        >
          <span aria-hidden="true">{open ? "▾" : "▸"}</span>
        </button>
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-fg">
          {title}
        </h3>
        {hidden && (
          <span className="rounded-full bg-elevation-2 px-2 py-0.5 text-xs text-fg-muted">
            Hidden
          </span>
        )}
        {!disabled && (
          <>
            <button
              type="button"
              aria-label={`Move ${title} up`}
              disabled={index === 0}
              onClick={() => onMove(index - 1)}
              className={iconButton}
            >
              <span aria-hidden="true">↑</span>
            </button>
            <button
              type="button"
              aria-label={`Move ${title} down`}
              disabled={index === count - 1}
              onClick={() => onMove(index + 1)}
              className={iconButton}
            >
              <span aria-hidden="true">↓</span>
            </button>
            {onToggleHidden && (
              <button
                type="button"
                aria-label={`${hidden ? "Show" : "Hide"} ${title}`}
                onClick={onToggleHidden}
                className={iconButton}
              >
                <span aria-hidden="true">{hidden ? "◌" : "◉"}</span>
              </button>
            )}
            {onDuplicate && (
              <button
                type="button"
                aria-label={`Duplicate ${title}`}
                onClick={onDuplicate}
                className={iconButton}
              >
                <span aria-hidden="true">⧉</span>
              </button>
            )}
            <button
              type="button"
              aria-label={`Remove ${title}`}
              onClick={onRemove}
              className={clsx(iconButton, "hover:text-danger")}
            >
              <span aria-hidden="true">✕</span>
            </button>
          </>
        )}
      </div>
      {open && (
        <div className="space-y-5 border-t border-line px-4 py-4">
          {children}
        </div>
      )}
    </li>
  );
}

/** The fields of one row or block, each editing its key of `data`. */
function DataFields({
  fields,
  data,
  onChange,
  id,
  ctx,
}: {
  fields: readonly Field[];
  data: Data;
  onChange: (data: Data) => void;
  id: string;
  ctx: EditorContext;
}) {
  return fields.map((field) => (
    <FieldValueEditor
      key={field.name}
      field={field}
      value={data[field.name]}
      onChange={(value) => onChange({ ...data, [field.name]: value })}
      id={`${id}.${field.name}`}
      ctx={ctx}
    />
  ));
}

const addButton =
  "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-accent ring-1 ring-inset ring-line-strong hover:bg-elevation-1";

function ArrayControl({
  field,
  label,
  value,
  onChange,
  id,
  ctx,
}: {
  field: ArrayField;
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  id: string;
  ctx: EditorContext;
}) {
  const rows: Data[] = (Array.isArray(value) ? value : []).map((row) =>
    isRecord(row) ? row : {},
  );
  const keys = useRowKeys(rows.length);

  return (
    <div className="space-y-2">
      {rows.length > 0 && (
        <ol className="space-y-2">
          {rows.map((row, i) => {
            const title = rowLabel(field.fields, row, `Row ${i + 1}`);
            return (
              <RowPanel
                key={keys.keys[i]}
                title={title}
                index={i}
                count={rows.length}
                disabled={ctx.disabled}
                onMove={(to) => {
                  keys.move(i, to);
                  onChange(moveItem(rows, i, to));
                }}
                onDuplicate={() => {
                  keys.insert(i + 1);
                  onChange([
                    ...rows.slice(0, i + 1),
                    structuredClone(row),
                    ...rows.slice(i + 1),
                  ]);
                }}
                onRemove={() => {
                  keys.remove(i);
                  onChange(rows.filter((_, j) => j !== i));
                }}
              >
                <DataFields
                  fields={field.fields}
                  data={row}
                  onChange={(next) =>
                    onChange(rows.map((r, j) => (j === i ? next : r)))
                  }
                  id={`${id}.${i}`}
                  ctx={ctx}
                />
              </RowPanel>
            );
          })}
        </ol>
      )}
      {!ctx.disabled && (
        <button
          type="button"
          onClick={() => {
            keys.add();
            onChange([...rows, {}]);
          }}
          className={addButton}
        >
          <span aria-hidden="true">+ </span>Add {label}
        </button>
      )}
    </div>
  );
}

type BlockItem = {
  /** A page block's row id, once saved. */
  id?: string;
  component: string;
  data: Data;
  hidden: boolean;
};

function readBlockItems(value: unknown): BlockItem[] {
  return (Array.isArray(value) ? value : []).map((item) =>
    isRecord(item)
      ? {
          ...(typeof item.id === "string" && { id: item.id }),
          component: typeof item.component === "string" ? item.component : "",
          data: isRecord(item.data) ? item.data : {},
          hidden: item.hidden === true,
        }
      : { component: "", data: {}, hidden: false },
  );
}

function BlocksControl({
  field,
  value,
  onChange,
  id,
  ctx,
}: {
  field: BlocksField;
  value: unknown;
  onChange: (value: unknown) => void;
  id: string;
  ctx: EditorContext;
}) {
  const items = readBlockItems(value);
  const keys = useRowKeys(items.length);
  const allowed = Object.entries(ctx.blocks).filter(
    ([key]) => !field.allow || field.allow.includes(key),
  );

  return (
    <div className="space-y-2">
      {items.length > 0 && (
        <ol className="space-y-2">
          {items.map((item, i) => {
            const block = Object.hasOwn(ctx.blocks, item.component)
              ? ctx.blocks[item.component]
              : undefined;
            const name = block?.name ?? `Unknown block "${item.component}"`;
            const heading = block ? rowLabel(block.fields, item.data, "") : "";
            const title = heading ? `${name}: ${heading}` : name;
            return (
              <RowPanel
                key={keys.keys[i]}
                title={title}
                index={i}
                count={items.length}
                disabled={ctx.disabled}
                onMove={(to) => {
                  keys.move(i, to);
                  onChange(moveItem(items, i, to));
                }}
                onDuplicate={
                  block
                    ? () => {
                        keys.insert(i + 1);
                        onChange([
                          ...items.slice(0, i + 1),
                          // A copy is a new block: no row id of its own yet.
                          { ...structuredClone(item), id: undefined },
                          ...items.slice(i + 1),
                        ]);
                      }
                    : undefined
                }
                onRemove={() => {
                  keys.remove(i);
                  onChange(items.filter((_, j) => j !== i));
                }}
                hidden={ctx.pageBlocks ? item.hidden : undefined}
                onToggleHidden={
                  ctx.pageBlocks
                    ? () =>
                        onChange(
                          items.map((it, j) =>
                            j === i ? { ...it, hidden: !it.hidden } : it,
                          ),
                        )
                    : undefined
                }
              >
                {block ? (
                  <DataFields
                    fields={block.fields}
                    data={item.data}
                    onChange={(data) =>
                      onChange(
                        items.map((it, j) => (j === i ? { ...it, data } : it)),
                      )
                    }
                    id={`${id}.${i}.data`}
                    ctx={ctx}
                  />
                ) : (
                  <p className="text-sm text-fg-muted">
                    This block no longer exists. Saving reports it: remove it to
                    save.
                  </p>
                )}
              </RowPanel>
            );
          })}
        </ol>
      )}
      {!ctx.disabled && allowed.length > 0 && (
        <AddBlockMenu
          choices={allowed}
          onAdd={(component) => {
            keys.add();
            onChange([...items, { component, data: {} }]);
          }}
        />
      )}
    </div>
  );
}

function AddBlockMenu({
  choices,
  onAdd,
}: {
  choices: [string, { name: string; description?: string }][];
  onAdd: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) menuRef.current?.querySelector("button")?.focus();
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className={addButton}
      >
        <span aria-hidden="true">+ </span>Add block
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Blocks"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          className="absolute z-20 mt-1 w-72 overflow-hidden rounded-lg bg-surface shadow-lg ring-1 ring-line"
        >
          {choices.map(([key, block]) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onAdd(key);
              }}
              className="block w-full px-3 py-2 text-left hover:bg-elevation-1 focus:bg-elevation-1 focus:outline-none"
            >
              <span className="block text-sm font-medium text-fg">
                {block.name}
              </span>
              {block.description && (
                <span className="block text-xs text-fg-muted">
                  {block.description}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Relationships with `many`: chips ---

function ManyRelationshipControl({
  field,
  label,
  value,
  onChange,
  ctx,
}: {
  field: RelationshipField;
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  ctx: EditorContext;
}) {
  const options = ctx.options.relationships[field.to] ?? [];
  const byId = new Map(options.map((option) => [option.id, option]));
  const ids = Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
  const remaining = options.filter((option) => !ids.includes(option.id));

  return (
    <div className="mt-2 space-y-2">
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {ids.map((id) => {
          const option = byId.get(id);
          const name = option ? optionLabel(option) : missingLabel(id);
          return (
            <li
              key={id}
              className={clsx(
                "inline-flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-sm",
                option
                  ? "bg-accent-soft text-accent-soft-fg"
                  : "bg-danger-soft text-danger-soft-fg",
              )}
            >
              {name}
              {!ctx.disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={() => onChange(ids.filter((other) => other !== id))}
                  className="rounded-full px-1.5 hover:bg-elevation-2"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              )}
            </li>
          );
        })}
        {ids.length === 0 && (
          <li className="text-sm text-fg-subtle">None yet.</li>
        )}
      </ul>
      {!ctx.disabled && remaining.length > 0 && (
        <Select
          aria-label={`Add to ${label}`}
          value=""
          onChange={(event) => {
            if (event.target.value) onChange([...ids, event.target.value]);
          }}
          className="max-w-xs"
        >
          <option value="">Add…</option>
          {remaining.map((option) => (
            <option key={option.id} value={option.id}>
              {optionLabel(option)}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}

// --- Uploads: a thumbnail, "Choose" and "Remove" ---

function MediaControl({
  value,
  onChange,
  ctx,
}: {
  value: unknown;
  onChange: (value: unknown) => void;
  ctx: EditorContext;
}) {
  // Images uploaded from this picker, newest first.
  const [uploaded, setUploaded] = useState<MediaOption[]>([]);
  const [choosing, setChoosing] = useState(false);
  const media = [
    ...uploaded,
    ...ctx.options.media.filter((m) => !uploaded.some((u) => u.id === m.id)),
  ];
  const stored = typeof value === "string" ? value : "";
  const current = media.find((image) => image.id === stored);

  return (
    <div className="flex items-center gap-3">
      <div className="h-16 w-24 shrink-0 overflow-hidden rounded-md bg-elevation-2 ring-1 ring-line">
        {current && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.url}
            alt=""
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={clsx(
            "truncate text-sm",
            stored === ""
              ? "text-fg-subtle"
              : current
                ? "text-fg"
                : "text-danger",
          )}
        >
          {stored === ""
            ? "No image"
            : current
              ? current.filename
              : missingLabel(stored)}
        </p>
        {!ctx.disabled && (
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => setChoosing(true)}
              className={addButton}
            >
              Choose
            </button>
            {stored !== "" && (
              <button
                type="button"
                onClick={() => onChange("")}
                className={clsx(addButton, "text-fg-soft")}
              >
                Remove
              </button>
            )}
          </div>
        )}
      </div>
      {choosing && (
        <MediaDialog
          media={media}
          selected={stored}
          upload={ctx.upload}
          onClose={() => setChoosing(false)}
          onPick={(image, isNew) => {
            if (isNew) setUploaded([image, ...uploaded]);
            onChange(image.id);
            setChoosing(false);
          }}
        />
      )}
    </div>
  );
}

function MediaDialog({
  media,
  selected,
  upload,
  onClose,
  onPick,
}: {
  media: readonly MediaOption[];
  selected: string;
  upload?: EditorContext["upload"];
  onClose: () => void;
  onPick: (image: MediaOption, isNew: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const titleId = useId();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  const q = query.trim().toLowerCase();
  const shown = q
    ? media.filter(
        (image) =>
          image.filename.toLowerCase().includes(q) ||
          (image.alt ?? "").toLowerCase().includes(q),
      )
    : media;

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !upload) return;
    const formData = new FormData();
    formData.set("file", file);
    setUploading(true);
    setError(null);
    try {
      const result = await upload(formData);
      if ("error" in result) setError(result.error);
      else onPick(result.media, true);
    } catch {
      setError("Upload failed. Try again.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl bg-surface shadow-xl ring-1 ring-line"
      >
        <div className="flex items-center gap-3 border-b border-line p-4">
          <h2 id={titleId} className="flex-1 text-base font-semibold text-fg">
            Choose an image
          </h2>
          {upload && (
            <label className={clsx(addButton, "cursor-pointer")}>
              {uploading ? "Uploading…" : "Upload new"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={onFile}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          )}
          <button
            type="button"
            onClick={onClose}
            className={clsx(addButton, "text-fg-soft")}
          >
            Cancel
          </button>
        </div>
        <div className="space-y-3 overflow-y-auto p-4">
          <Input
            ref={searchRef}
            type="search"
            aria-label="Search images"
            placeholder="Search by file name or alt text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          {shown.length === 0 ? (
            <p className="text-sm text-fg-muted">No images found.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {shown.map((image) => (
                <li key={image.id}>
                  <button
                    type="button"
                    aria-label={image.filename}
                    aria-pressed={image.id === selected}
                    onClick={() => onPick(image, false)}
                    className={clsx(
                      "flex w-full flex-col gap-1 rounded-lg p-2 text-left text-xs text-fg-soft ring-1 hover:bg-elevation-1",
                      image.id === selected
                        ? "ring-2 ring-accent"
                        : "ring-line",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.url}
                      alt=""
                      className="h-20 w-full rounded-md object-cover"
                    />
                    <span className="truncate">{image.filename}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
