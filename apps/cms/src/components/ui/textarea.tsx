import clsx from "clsx";
import { forwardRef } from "react";
import type { TextareaHTMLAttributes } from "react";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className, invalid, rows = 4, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={invalid || undefined}
        className={clsx(
          "block w-full rounded-lg border-0 px-3 py-2 text-sm text-fg shadow-sm ring-1 ring-inset placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-inset disabled:cursor-not-allowed disabled:bg-elevation-1 disabled:text-fg-muted",
          invalid
            ? "ring-danger-line focus:ring-danger"
            : "ring-line-strong focus:ring-accent",
          className,
        )}
        {...props}
      />
    );
  },
);
