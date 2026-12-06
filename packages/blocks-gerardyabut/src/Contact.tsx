import type { ResolvedProps } from "@custom-cms/blocks";
import type { contact } from "./configs";
import { safeHref } from "./safe";

export function Contact({
  anchor,
  eyebrow,
  heading,
  body,
  buttonLabel,
  buttonHref,
}: ResolvedProps<typeof contact>) {
  const href = safeHref(buttonHref);
  return (
    <section
      id={anchor || undefined}
      className="border-t border-border bg-surface"
    >
      <div className="mx-auto max-w-6xl px-6 py-24 text-center">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
            {eyebrow}
          </p>
        )}
        <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-bold text-foreground sm:text-5xl text-balance">
          {heading}
        </h2>
        {body && (
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">{body}</p>
        )}
        {href && (
          <a
            href={href}
            className="mt-10 inline-block rounded-lg bg-gradient-ember px-8 py-4 text-sm font-semibold text-ember-foreground shadow-ember transition-transform hover:scale-[1.03]"
          >
            {buttonLabel || "Get in touch"}
          </a>
        )}
      </div>
    </section>
  );
}
