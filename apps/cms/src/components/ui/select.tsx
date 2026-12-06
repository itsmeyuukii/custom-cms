import clsx from "clsx";
import { forwardRef } from "react";
import type { SelectHTMLAttributes } from "react";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  invalid?: boolean;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ className, invalid, ...props }, ref) {
    return (
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={clsx(
          "block w-full rounded-lg border-0 px-3 py-2 text-sm text-fg shadow-sm ring-1 ring-inset focus:outline-none focus:ring-2 focus:ring-inset disabled:cursor-not-allowed disabled:bg-elevation-1 disabled:text-fg-muted",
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
