// A site's domain (docs/MULTI_SITE_PLAN.md §4): where its frontend is
// deployed, used for "View live" links and nothing else. An https origin
// (http://localhost too, in development), stored without a trailing
// slash, so `${domain}/${slug}` is always a well-formed URL.

const MESSAGE =
  "Domain must be an https:// address with nothing after the host, e.g. https://example.dev";

export function parseSiteDomain(
  input: string,
  { dev = false }: { dev?: boolean } = {},
): { ok: true; domain: string | null } | { ok: false; message: string } {
  const value = input.trim();
  if (value === "") return { ok: true, domain: null };

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, message: MESSAGE };
  }
  const allowed =
    url.protocol === "https:" ||
    (dev && url.protocol === "http:" && url.hostname === "localhost");
  // Only an origin: no path, query, fragment or credentials.
  const bare =
    url.pathname === "/" &&
    !url.search &&
    !url.hash &&
    !url.username &&
    !url.password &&
    !value.includes("?") &&
    !value.includes("#");
  if (!allowed || !bare) return { ok: false, message: MESSAGE };
  return { ok: true, domain: url.origin };
}
