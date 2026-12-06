import clsx from "clsx";
import { forwardRef } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";

type CheckboxProps = InputHTMLAttributes<HTMLInputElement>;

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        type="checkbox"
        className={clsx(
          "h-4 w-4 rounded border-line-strong text-accent focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2",
          className,
        )}
        {...props}
      />
    );
  },
);

export function CheckboxField({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={clsx("flex items-center gap-2 text-sm text-fg", className)}
    >
      {children}
    </label>
  );
}
