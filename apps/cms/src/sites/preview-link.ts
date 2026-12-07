// Where the admin's Preview button sends an editor
// (docs/SITE_PREVIEW_PLAN.md §4): the site's /api/draft, with a signed
// link minted on the click and valid for 10 minutes.

import { signPreview } from "@custom-cms/preview";

const LINK_LIFETIME_MS = 10 * 60_000;

/** A page's path on its site: the home page lives at /. */
export function pagePath(slug: string): string {
  return slug === "home" ? "/" : `/${slug}`;
}

/** The site's preview link, or null without a domain or a secret. */
export async function previewUrl({
  site,
  domain,
  secret,
  path,
  now = Date.now(),
}: {
  site: string;
  domain: string | null;
  secret: string | undefined;
  path: string;
  now?: number;
}): Promise<string | null> {
  if (!domain || !secret) return null;
  const token = await signPreview(secret, {
    site,
    path,
    exp: now + LINK_LIFETIME_MS,
  });
  return `${domain}/api/draft?token=${encodeURIComponent(token)}`;
}
