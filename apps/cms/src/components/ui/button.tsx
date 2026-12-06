import clsx from "clsx";
import { forwardRef } from "react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { Link } from "./link";

const variants = {
  primary:
    "bg-accent text-accent-fg hover:bg-accent-hover focus-visible:ring-accent",
  secondary:
    "bg-surface text-fg ring-1 ring-inset ring-line-strong hover:bg-elevation-1 focus-visible:ring-accent",
  danger:
    "bg-danger text-danger-fg hover:bg-danger-hover focus-visible:ring-danger",
} as const;

type ButtonVariant = keyof typeof variants;

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  href?: undefined;
};

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: ButtonVariant;
  href: string;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ variant = "primary", className, ...props }, ref) {
    return (
      <button
        ref={ref}
        className={clsx(base, variants[variant], className)}
        {...props}
      />
    );
  },
);

export const ButtonLink = forwardRef<HTMLAnchorElement, ButtonLinkProps>(
  function ButtonLink({ variant = "primary", className, ...props }, ref) {
    return (
      <Link
        ref={ref}
        className={clsx(base, variants[variant], className)}
        {...props}
      />
    );
  },
);
