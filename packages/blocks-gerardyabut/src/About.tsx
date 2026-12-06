import type { ResolvedProps } from "@custom-cms/blocks";
import type { about } from "./configs";
import { safeImage } from "./safe";
import { SectionHeading } from "./SectionHeading";

export function About({
  anchor,
  eyebrow,
  heading,
  body,
  image,
}: ResolvedProps<typeof about>) {
  const portrait = safeImage(image);
  return (
    <section id={anchor || undefined} className="mx-auto max-w-6xl px-6 py-24">
      <div className="grid items-center gap-12 md:grid-cols-5">
        {portrait && (
          <div className="md:col-span-2">
            <div className="overflow-hidden rounded-2xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element -- a library component, used by apps with different image setups; the URL is checked by safeImage */}
              <img
                src={portrait.url}
                alt={portrait.alt ?? "Portrait"}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover"
              />
            </div>
          </div>
        )}
        <div className={portrait ? "md:col-span-3" : "md:col-span-5"}>
          <SectionHeading eyebrow={eyebrow ?? "About"} title={heading} />
          {body && (
            <p className="mt-6 max-w-xl whitespace-pre-line text-lg leading-relaxed text-muted-foreground">
              {body}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
