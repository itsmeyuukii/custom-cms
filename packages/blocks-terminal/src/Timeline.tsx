import type { ResolvedProps } from "@custom-cms/blocks";
import type { timeline } from "./configs";
import { Section, SectionHeading } from "./Section";

export function Timeline({
  anchor,
  scheme,
  index,
  heading,
  entries = [],
}: ResolvedProps<typeof timeline>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <SectionHeading index={index} heading={heading} />
        <ol className="t-rule mt-10 space-y-10 border-l pl-6">
          {entries.map((entry, i) => (
            <li key={`${i}-${entry.period}`} className="relative">
              <span
                aria-hidden
                className="absolute -left-[1.85rem] top-1.5 size-2.5 rounded-full bg-[var(--t-accent)]"
              />
              <p className="t-muted text-sm">{entry.period}</p>
              <h3 className="mt-1 text-lg font-semibold">{entry.role}</h3>
              {entry.company && <p className="t-accent">{entry.company}</p>}
              {entry.description && (
                <p className="t-muted mt-3 max-w-2xl leading-relaxed">
                  {entry.description}
                </p>
              )}
              {entry.tags && entry.tags.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2 text-xs">
                  {entry.tags.map((tag, j) => (
                    <li
                      key={`${j}-${tag.label}`}
                      className="t-rule rounded border px-2 py-0.5"
                    >
                      {tag.label}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
