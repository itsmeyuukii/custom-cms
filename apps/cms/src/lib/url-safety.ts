// URL checks for block data (docs/URL_SAFETY_PLAN.md, SECURITY_REVIEW #8
// and #9). Pure string checks, so both block validation (on write) and
// the block components (on render) use them.

/** Media uploads live on Vercel Blob (docs/MEDIA_PLAN.md). */
export const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/**
 * Rejects what browsers quietly rewrite before reading a URL: leading or
 * trailing whitespace, control characters anywhere (they're stripped, so
 * `java\tscript:` becomes `javascript:`), and backslashes (read as `/`,
 * so `/\host` becomes `//host`).
 */
function hasNoTricks(url: string): boolean {
  return url === url.trim() && !/[\u0000-\u001f\u007f\\]/.test(url);
}

/** A path on this site, without turning into `//host`. */
function isSitePath(url: string): boolean {
  return url.startsWith("/") && !url.startsWith("//");
}

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** An https URL on Vercel Blob: a file this app uploaded, or could have. */
export function isBlobUrl(url: string): boolean {
  if (!hasNoTricks(url)) return false;
  const parsed = parse(url);
  return (
    parsed !== null &&
    parsed.protocol === "https:" &&
    parsed.username === "" &&
    parsed.password === "" &&
    parsed.hostname.endsWith(BLOB_HOST_SUFFIX)
  );
}

/** A path on this site, or an https URL on Vercel Blob. */
export function isAllowedImageUrl(url: string): boolean {
  if (!hasNoTricks(url)) return false;
  return isSitePath(url) || isBlobUrl(url);
}

/** A path on this site, a #anchor, or an http(s)/mailto URL. */
export function isSafeLinkUrl(url: string): boolean {
  if (!hasNoTricks(url)) return false;
  if (isSitePath(url) || url.startsWith("#")) return true;

  const parsed = parse(url);
  return parsed !== null && LINK_PROTOCOLS.has(parsed.protocol);
}

/**
 * The URL formats a text field can declare (`format` in src/fields/), with
 * the rule each one shows an editor when it fails.
 */
export const URL_FORMATS = {
  "image-url": {
    validate: isAllowedImageUrl,
    message:
      "must be a path on this site (/...) or a Vercel Blob URL from the Media library",
  },
  "link-url": {
    validate: isSafeLinkUrl,
    message:
      "must be a path on this site (/...), a #anchor, or an http, https or mailto URL",
  },
} as const;

export type UrlFormat = keyof typeof URL_FORMATS;
