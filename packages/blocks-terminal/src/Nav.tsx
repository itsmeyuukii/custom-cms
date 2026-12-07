import type { ResolvedProps } from "@custom-cms/blocks";
import type { nav } from "./configs";
import { safeHref } from "./safe";
import { pad, Section } from "./Section";

export function Nav({ scheme, items = [] }: ResolvedProps<typeof nav>) {
  const links = items.flatMap((item) => {
    const href = safeHref(item.href);
    return href ? [{ label: item.label, href }] : [];
  });

  return (
    <Section
      scheme={scheme}
      className="t-rule sticky top-0 z-20 border-b backdrop-blur"
    >
      <nav aria-label="Sections" className="mx-auto max-w-5xl px-6">
        <ul className="flex flex-wrap gap-x-6 gap-y-1 py-3 text-sm">
          {links.map((link, i) => (
            <li key={`${i}-${link.href}`}>
              <a
                href={link.href}
                className="group inline-flex gap-2 py-1 hover:text-[var(--t-accent)]"
              >
                <span className="t-accent">{pad(i)}</span>
                <span>{link.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </Section>
  );
}
