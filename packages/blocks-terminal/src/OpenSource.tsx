import type { ResolvedProps } from "@custom-cms/blocks";
import type { openSource } from "./configs";
import { safeHref } from "./safe";
import { Section, SectionHeading } from "./Section";

export function OpenSource({
  anchor,
  scheme,
  index,
  heading,
  stats = [],
  repos = [],
}: ResolvedProps<typeof openSource>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <SectionHeading index={index} heading={heading} />
        {stats.length > 0 && (
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            {stats.map((stat, i) => (
              <div key={`${i}-${stat.label}`} className="flex flex-col">
                <dt className="t-muted order-2 text-xs uppercase tracking-widest">
                  {stat.label}
                </dt>
                <dd className="t-accent order-1 text-2xl font-semibold">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <ul className="mt-10 grid gap-3 md:grid-cols-2">
          {repos.map((repo, i) => {
            const href = safeHref(repo.href);
            const body = (
              <>
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-semibold">{repo.name}</span>
                  {repo.stars && (
                    <span className="t-muted text-xs">★ {repo.stars}</span>
                  )}
                </span>
                {repo.description && (
                  <span className="t-muted mt-2 block text-sm">
                    {repo.description}
                  </span>
                )}
                {repo.language && (
                  <span className="t-accent mt-3 block text-xs">
                    {repo.language}
                  </span>
                )}
              </>
            );
            return (
              <li key={`${i}-${repo.name}`}>
                {href ? (
                  <a
                    href={href}
                    className="t-panel block p-5 transition-colors hover:border-[var(--t-accent)]"
                  >
                    {body}
                  </a>
                ) : (
                  <div className="t-panel p-5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
