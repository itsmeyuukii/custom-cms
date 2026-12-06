import Link from "next/link";
import { isSafeLinkUrl } from "@custom-cms/blocks";
import type { SiteSettings } from "@custom-cms/blocks-gerardyabut";

// The nav, from the site's settings (docs/BLOCK_LIBRARIES_PLAN.md §2).
// Links were checked when saved; checked again here, like block links.

export function SiteNav({ settings }: { settings: SiteSettings }) {
  const links = (settings.navLinks ?? []).filter((l) => isSafeLinkUrl(l.href));

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-foreground"
        >
          {settings.name}
          <span className="text-ember">.</span>
        </Link>
        {links.length > 0 && (
          <nav className="hidden items-center gap-8 md:flex">
            {links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}
        {settings.email && (
          <a
            href={`mailto:${settings.email}`}
            className="rounded-lg bg-gradient-ember px-4 py-2 text-sm font-semibold text-ember-foreground transition-transform hover:scale-[1.03]"
          >
            Hire me
          </a>
        )}
      </div>
    </header>
  );
}
