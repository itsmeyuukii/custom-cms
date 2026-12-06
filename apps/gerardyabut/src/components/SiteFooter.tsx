import { isSafeLinkUrl } from "@custom-cms/blocks";
import type { SiteSettings } from "@custom-cms/blocks-gerardyabut";

// The footer, from the site's settings (docs/BLOCK_LIBRARIES_PLAN.md §2).
// Links were checked when saved; checked again here, like block links.

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const socials = (settings.socials ?? []).filter((s) => isSafeLinkUrl(s.href));

  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-10 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} {settings.name}. All rights reserved.
        </p>
        {socials.length > 0 && (
          <ul className="flex items-center gap-6">
            {socials.map((social) => (
              <li key={social.label}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-muted-foreground transition-colors hover:text-ember"
                >
                  {social.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
