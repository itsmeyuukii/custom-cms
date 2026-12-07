"use client";

// A mock search result at the top of the SEO tab (docs/SEO_PLAN.md §4),
// following the form's title, slug and description as they're edited.

import { useRef, useState } from "react";
import {
  clip,
  DESC_LENGTH,
  searchPreview,
  TITLE_LENGTH,
  type PreviewInput,
} from "../search-preview";
import { formValue, useFormInput } from "./useFormInput";

export function SearchPreview(props: Omit<PreviewInput, "values">) {
  const ref = useRef<HTMLElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const names = [...props.titleFields, ...props.descFields, props.slugField];
  useFormInput(ref, (form) =>
    setValues(
      Object.fromEntries(names.map((name) => [name, formValue(form, name)])),
    ),
  );
  const { url, title, description } = searchPreview({ ...props, values });

  return (
    <figure
      ref={ref}
      aria-label="Search preview"
      className="rounded-lg bg-elevation-1 p-4 ring-1 ring-line"
    >
      <figcaption className="mb-2 text-xs font-medium text-fg-subtle">
        In search results
      </figcaption>
      <p className="truncate text-sm text-fg-muted">{url}</p>
      <p className="mt-1 text-lg text-accent">{clip(title, TITLE_LENGTH)}</p>
      <p className="mt-1 text-sm text-fg-muted">
        {description
          ? clip(description, DESC_LENGTH)
          : "No description: search engines will pick text from the page."}
      </p>
    </figure>
  );
}
