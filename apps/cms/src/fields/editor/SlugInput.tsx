"use client";

// A slug field (docs/ADMIN_UI_PLAN.md §4). Empty, it follows the form's
// `follow` input (the title) until edited by hand. Saved, it's locked
// behind "Unlock": changing a slug breaks every link to the old one.

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

/** "Hello World!" -> "hello-world". */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function SlugInput({
  id,
  name,
  follow,
  defaultValue = "",
  required,
  disabled,
  placeholder,
  describedBy,
}: {
  id: string;
  name: string;
  /** The name of the input the slug is made from. */
  follow: string;
  defaultValue?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  describedBy?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [locked, setLocked] = useState(defaultValue !== "");
  // Follows the title only while nobody has typed a slug.
  const following = useRef(defaultValue === "");
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const source = ref.current?.form?.elements.namedItem(follow);
    if (!(source instanceof HTMLInputElement)) return;
    const onInput = () => {
      if (following.current) setValue(slugify(source.value));
    };
    source.addEventListener("input", onInput);
    return () => source.removeEventListener("input", onInput);
  }, [follow]);

  return (
    <div className="flex gap-2">
      <Input
        ref={ref}
        id={id}
        name={name}
        type="text"
        value={value}
        onChange={(event) => {
          following.current = false;
          setValue(event.target.value);
        }}
        readOnly={locked}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        aria-describedby={describedBy}
        className={locked ? "bg-elevation-1 text-fg-muted" : undefined}
      />
      {locked && !disabled && (
        <button
          type="button"
          aria-label="Unlock slug"
          onClick={() => {
            setLocked(false);
            ref.current?.focus();
          }}
          className="shrink-0 rounded-lg px-3 text-sm font-medium text-accent ring-1 ring-inset ring-line-strong hover:bg-elevation-1"
        >
          Unlock
        </button>
      )}
    </div>
  );
}
