import type { ReactNode } from "react";

/**
 * The element every terminal block renders on: the `.terminal` scope its
 * theme is defined in (docs/TERMINAL_BLOCKS_PLAN.md §2), with the block's
 * scheme and anchor.
 */
export function Section({
  anchor,
  scheme,
  className = "",
  children,
}: {
  anchor?: string;
  scheme?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={anchor || undefined}
      data-scheme={scheme === "paper" ? "paper" : "dark"}
      className={`terminal ${className}`.trim()}
    >
      {children}
    </section>
  );
}

/** "01 / Heading", the number in the accent colour when there is one. */
export function SectionHeading({
  index,
  heading,
}: {
  index?: string;
  heading: string;
}) {
  return (
    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
      {index && <span className="t-accent">{index} / </span>}
      {heading}
    </h2>
  );
}

/** "01", "02", ... for a 0-based position. */
export function pad(position: number): string {
  return String(position + 1).padStart(2, "0");
}
