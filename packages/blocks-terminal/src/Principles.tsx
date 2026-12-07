import type { ResolvedProps } from "@custom-cms/blocks";
import type { principles } from "./configs";
import { pad, Section, SectionHeading } from "./Section";

export function Principles({
  anchor,
  scheme,
  index,
  heading,
  items = [],
}: ResolvedProps<typeof principles>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <SectionHeading index={index} heading={heading} />
        <ol className="t-rule mt-10 divide-y border-y">
          {items.map((item, i) => (
            <li
              key={`${i}-${item.title}`}
              className="t-rule grid gap-2 py-6 sm:grid-cols-[4rem_16rem_1fr] sm:gap-6"
            >
              <span className="t-accent text-sm">{pad(i)}</span>
              <h3 className="font-semibold">{item.title}</h3>
              {item.description && (
                <p className="t-muted leading-relaxed">{item.description}</p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
