import clsx from "clsx";
import type { ComponentPropsWithoutRef } from "react";

const colors = {
  zinc: "bg-elevation-2 text-fg-soft",
  green: "bg-success-soft text-success-soft-fg",
  yellow: "bg-warning-soft text-warning-soft-fg",
  red: "bg-danger-soft text-danger-soft-fg",
  indigo: "bg-accent-soft text-accent-soft-fg",
} as const;

type BadgeColor = keyof typeof colors;

type BadgeProps = ComponentPropsWithoutRef<"span"> & {
  color?: BadgeColor;
};

export function Badge({ color = "zinc", className, ...props }: BadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-md px-2 py-1 text-xs font-medium",
        colors[color],
        className,
      )}
      {...props}
    />
  );
}
