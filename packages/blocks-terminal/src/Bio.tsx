import type { ResolvedProps } from "@custom-cms/blocks";
import type { bio } from "./configs";
import { Section, SectionHeading } from "./Section";

export function Bio({
  anchor,
  scheme,
  index,
  heading,
  paragraphs = [],
  signature,
}: ResolvedProps<typeof bio>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-16 sm:py-24 md:grid-cols-[14rem_1fr]">
        <SectionHeading index={index} heading={heading} />
        <div className="space-y-5 leading-relaxed">
          {paragraphs.map((paragraph, i) => (
            <p key={i} className={i === 0 ? "text-lg" : "t-muted"}>
              {paragraph.text}
            </p>
          ))}
          {signature && <p className="t-accent pt-2">{signature}</p>}
        </div>
      </div>
    </Section>
  );
}
