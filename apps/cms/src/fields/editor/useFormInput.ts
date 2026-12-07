"use client";

// Follows the enclosing form as it's edited (docs/SEO_PLAN.md §4): calls
// `read` with the form now and after every input in it. Read a tick
// later, so controls that update each other on input (a slug following
// its title) have settled. No field control changes shape for this.

import { type RefObject, useEffect } from "react";

export function useFormInput(
  ref: RefObject<HTMLElement | null>,
  read: (form: HTMLFormElement) => void,
) {
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    read(form);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onInput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => read(form), 0);
    };
    form.addEventListener("input", onInput);
    return () => {
      clearTimeout(timer);
      form.removeEventListener("input", onInput);
    };
    // `read` is a fresh closure every render; the form doesn't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}

/** A named control's current value, "" when the form has none. */
export function formValue(form: HTMLFormElement, name: string): string {
  const control = form.elements.namedItem(name);
  return control && "value" in control ? String(control.value) : "";
}
