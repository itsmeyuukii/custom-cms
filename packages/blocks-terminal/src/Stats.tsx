import type { ResolvedProps } from "@custom-cms/blocks";
import type { stats as config } from "./configs";
import { Section, SectionHeading } from "./Section";

export function Stats({
  anchor,
  scheme,
  index,
  heading,
  stats = [],
}: ResolvedProps<typeof config>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        {heading && <SectionHeading index={index} heading={heading} />}
        <dl
          className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${heading ? "mt-10" : ""}`}
        >
          {stats.map((stat, i) => (
            <div
              key={`${i}-${stat.label}`}
              className="t-panel flex flex-col p-5"
            >
              <dt className="t-muted order-2 mt-2 text-xs uppercase tracking-widest">
                {stat.label}
              </dt>
              <dd className="t-accent order-1 text-3xl font-semibold sm:text-4xl">
                {stat.value}
              </dd>
              {stat.note && (
                <dd className="t-muted order-3 mt-1 text-xs">{stat.note}</dd>
              )}
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
