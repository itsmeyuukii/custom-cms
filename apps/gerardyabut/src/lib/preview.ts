// Draft Mode's entry and exit (docs/SITE_PREVIEW_PLAN.md §3). The CMS
// sends an editor here with a signed, short-lived link; the routes in
// src/app/api/draft/ only turn Draft Mode on for a link that checks out.

import { safePreviewPath, verifyPreview } from "@custom-cms/preview";

/** The path a genuine preview link for this site points at, else null. */
export async function previewTarget(
  token: string | null,
): Promise<string | null> {
  const secret = process.env.CMS_PREVIEW_SECRET;
  const site = process.env.CMS_SITE;
  if (!token || !secret || !site) return null;
  const verified = await verifyPreview(secret, token, { site });
  return verified?.path ?? null;
}

/** Back to the page on this site the visitor came from, else home. */
export function exitPath(request: Request): string {
  const referer = request.headers.get("referer");
  if (!referer) return "/";
  try {
    const from = new URL(referer);
    if (from.origin !== new URL(request.url).origin) return "/";
    return safePreviewPath(from.pathname) ?? "/";
  } catch {
    return "/";
  }
}
