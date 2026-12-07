"use client";

// A text field's character count against the length search results
// show (docs/SEO_PLAN.md §4). A hint, not a rule: nothing is refused.

import clsx from "clsx";
import { useRef, useState } from "react";
import { formValue, useFormInput } from "./useFormInput";

export function LengthCounter({
  target,
  max,
}: {
  /** The field's name in the form. */
  target: string;
  max: number;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [length, setLength] = useState(0);
  useFormInput(ref, (form) => setLength(formValue(form, target).length));
  const over = length > max;

  return (
    <p
      ref={ref}
      className={clsx(
        "text-xs tabular-nums",
        over ? "text-warning-soft-fg" : "text-fg-subtle",
      )}
    >
      {length} / {max}
      {over && ", longer than search results show"}
    </p>
  );
}
