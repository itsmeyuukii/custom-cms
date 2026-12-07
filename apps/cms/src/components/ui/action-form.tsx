"use client";

// A form that shows its server action's expected error and keeps what
// the editor typed (docs/FORM_ERRORS_PLAN.md §2). The page around it
// stays a Server Component: its fields are passed in as children.

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import type { FormState } from "@/lib/form-errors";
import { ErrorMessage } from "./fieldset";

const initialState: FormState = { error: null };

/** The form's values as one string, to tell whether anything changed. */
function snapshot(form: HTMLFormElement): string {
  return JSON.stringify(
    [...new FormData(form)].map(([key, value]) => [
      key,
      typeof value === "string" ? value : value.name,
    ]),
  );
}

export function ActionForm({
  action,
  resetOnSuccess = false,
  successMessage,
  guardUnsaved = false,
  id,
  className,
  children,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  /** For "add" forms; edit forms keep their (now saved) values. */
  resetOnSuccess?: boolean;
  /** Shown after a submit succeeds, for forms that stay on the page. */
  successMessage?: string;
  /**
   * For edit forms (docs/ADMIN_UI_PLAN.md §6): Ctrl/Cmd+S saves, and
   * leaving with unsaved changes asks first.
   */
  guardUnsaved?: boolean;
  /** Lets a submit button outside the form (in a header) target it. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  // What was last saved (or loaded), and what is being saved now.
  const saved = useRef<string | null>(null);
  const submitting = useRef<string | null>(null);

  useEffect(() => {
    if (resetOnSuccess && state !== initialState && state.error === null) {
      formRef.current?.reset();
    }
  }, [state, resetOnSuccess]);

  useEffect(() => {
    if (state !== initialState && state.error === null) {
      // Read back from the form: a save can change what it holds (a new
      // block's row id), and the page re-renders with the save.
      saved.current = formRef.current
        ? snapshot(formRef.current)
        : submitting.current;
    }
  }, [state]);

  useEffect(() => {
    const form = formRef.current;
    if (!guardUnsaved || !form) return;
    saved.current = snapshot(form);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (snapshot(form) !== saved.current) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [guardUnsaved]);

  // JavaScript submits go through onSubmit: React resets a form after
  // every action it runs itself, which would wipe the editor's input
  // exactly when it was rejected, and preventDefault() stops React from
  // running it. `action` stays set for what it adds without JavaScript:
  // the progressive-enhancement fields a plain POST can submit.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // With the clicked button's name and value (Save draft or Publish).
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    submitting.current = snapshot(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form
      ref={formRef}
      id={id}
      action={formAction}
      onSubmit={handleSubmit}
      className={className}
    >
      {children}
      {state.error && (
        <ErrorMessage role="alert" className="mt-4">
          {state.error}
        </ErrorMessage>
      )}
      {(state.message ?? successMessage) &&
        state !== initialState &&
        state.error === null && (
          <p role="status" className="mt-4 text-sm text-success-soft-fg">
            {state.message ?? successMessage}
          </p>
        )}
    </form>
  );
}
