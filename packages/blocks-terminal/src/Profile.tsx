import type { ResolvedProps } from "@custom-cms/blocks";
import type { profile } from "./configs";
import { safeHref, safeImage } from "./safe";
import { Section } from "./Section";

export function Profile({
  anchor,
  scheme,
  name,
  role,
  summary,
  photo,
  meta = [],
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: ResolvedProps<typeof profile>) {
  const image = safeImage(photo);
  const primary = primaryLabel ? safeHref(primaryHref) : undefined;
  const secondary = secondaryLabel ? safeHref(secondaryHref) : undefined;

  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto grid max-w-5xl gap-10 px-6 py-16 sm:py-24 md:grid-cols-[1fr_18rem] md:items-start">
        <div>
          {role && <p className="t-accent text-sm">{role}</p>}
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            {name}
          </h1>
          {summary && (
            <p className="t-muted mt-6 max-w-2xl leading-relaxed">{summary}</p>
          )}
          {(primary || secondary) && (
            <div className="mt-8 flex flex-wrap gap-3">
              {primary && (
                <a href={primary} className="t-button" data-primary="">
                  {primaryLabel}
                </a>
              )}
              {secondary && (
                <a href={secondary} className="t-button">
                  {secondaryLabel}
                </a>
              )}
            </div>
          )}
        </div>

        {(image || meta.length > 0) && (
          <div className="t-panel overflow-hidden">
            {image && (
              // A Media URL on an allowed host; next/image would tie the
              // library to Next.js.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.url}
                alt={image.alt ?? ""}
                className="aspect-square w-full object-cover"
              />
            )}
            {meta.length > 0 && (
              <dl className="space-y-2 p-4 text-sm">
                {meta.map((fact, i) => (
                  <div key={`${i}-${fact.key}`} className="flex gap-2">
                    <dt className="t-accent shrink-0">{fact.key}</dt>
                    <span aria-hidden className="t-muted">
                      :
                    </span>
                    <dd className="min-w-0 break-words">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
      </div>
    </Section>
  );
}
