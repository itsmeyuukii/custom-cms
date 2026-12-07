// @custom-cms/preview (docs/SITE_PREVIEW_PLAN.md §1): the signed,
// short-lived link the CMS hands an editor's browser so a site turns on
// Draft Mode. Both sides hold the site's preview secret; the link is
// "<payload>.<signature>", the payload base64url JSON, the signature an
// HMAC-SHA256 of it. Web Crypto only, so it runs in any runtime.

export type PreviewClaims = { site: string; path: string; exp: number };

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payload),
  );
  return toBase64Url(new Uint8Array(signature));
}

/** Equal strings, compared without stopping at the first difference. */
export function constantTimeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

/**
 * The path if it's a plain path on the same site ("/", "/about"), else
 * null: a preview link must never redirect somewhere else.
 */
export function safePreviewPath(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (/[\\\s]/.test(path) || /[\u0000-\u001f]/.test(path)) return null;
  return path;
}

/** A link token for `path` on `site`, valid until `exp` (ms). */
export async function signPreview(
  secret: string,
  claims: PreviewClaims,
): Promise<string> {
  if (!secret) throw new Error("No preview secret");
  if (!safePreviewPath(claims.path)) {
    throw new Error(`Unsafe preview path: ${claims.path}`);
  }
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  return `${payload}.${await sign(secret, payload)}`;
}

/** The token's path when it's genuine, for `site`, and not expired. */
export async function verifyPreview(
  secret: string,
  token: string,
  { site, now = Date.now() }: { site: string; now?: number },
): Promise<{ path: string } | null> {
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts;
  if (!constantTimeEqual(await sign(secret, payload), signature)) return null;

  const json = fromBase64Url(payload);
  if (json === null) return null;
  let claims: unknown;
  try {
    claims = JSON.parse(json);
  } catch {
    return null;
  }
  if (
    typeof claims !== "object" ||
    claims === null ||
    !("site" in claims && "path" in claims && "exp" in claims)
  ) {
    return null;
  }
  const { site: claimedSite, path, exp } = claims as Record<string, unknown>;
  if (claimedSite !== site || typeof exp !== "number" || exp < now) {
    return null;
  }
  const safe = typeof path === "string" ? safePreviewPath(path) : null;
  return safe ? { path: safe } : null;
}
