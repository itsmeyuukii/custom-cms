import type { ResolvedProps } from "@custom-cms/blocks";
import type { contact } from "./configs";
import { safeHref } from "./safe";
import { Section, SectionHeading } from "./Section";

export function Contact({
  anchor,
  scheme,
  index,
  heading,
  intro,
  rows = [],
}: ResolvedProps<typeof contact>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <SectionHeading index={index} heading={heading} />
        {intro && (
          <p className="t-muted mt-4 max-w-2xl leading-relaxed">{intro}</p>
        )}
        <ul className="t-rule mt-10 divide-y border-y">
          {rows.map((row, i) => {
            const href = safeHref(row.href);
            const body = (
              <>
                <span className="t-muted">{row.label}</span>
                <span className="text-right break-all">{row.value}</span>
              </>
            );
            const className =
              "t-rule flex items-baseline justify-between gap-6 py-4";
            return (
              <li key={`${i}-${row.label}`}>
                {href ? (
                  <a
                    href={href}
                    className={`${className} hover:text-[var(--t-accent)]`}
                  >
                    {body}
                  </a>
                ) : (
                  <div className={className}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
