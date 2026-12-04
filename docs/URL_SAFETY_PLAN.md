# Block URL Safety — Design Plan

Goal: URLs in block data can only point where they should. CardGrid
images come from this site or Vercel Blob
([SECURITY_REVIEW.md](SECURITY_REVIEW.md) #8). Hero links can't be
`javascript:` (#9). Then the CSP's `img-src` narrows to match.

**Status: done (2026-12-04). All three phases complete.**

**Partly superseded (2026-12-05) by
[TYPED_CONFIG_PLAN.md](TYPED_CONFIG_PLAN.md).** The Ajv formats below
became `format: "image-url"` and `format: "link-url"` on text fields in
the block configs, checked by the same functions with the same messages
(`URL_FORMATS` in `src/lib/url-safety.ts`). The render guards and the
CSP are unchanged.

Phase 3: the CSP's `img-src` is now
`'self' data: blob: https://*.public.blob.vercel-storage.com`, built
from the same `BLOB_HOST_SUFFIX` the validation uses. The unit test
was changed first and failed. The full local Playwright suite passes
under the narrower policy, including the CSP-violation check across
login and admin forms.

Phase 2: `block-validation.ts` registers the `image-url` and
`link-url` formats, and reports them as a readable rule ("must be a
path on this site (/...) or a Vercel Blob URL from the Media library")
instead of Ajv's `must match format`. Unit tests were written first and
failed with "unknown format". Migration `20261204060000_block_url_formats`
adds the formats to the stored `hero` and `card-grid` schemas, and was
checked by applying it to the dev and test databases and reading the
schemas back. The seed creates them with the formats. Before the
migration, the dev database had 1 block and no URL the new rules
reject. There's an integration test against the test database, and a
Playwright test that a Hero with `javascript:` shows the rule and
keeps the JSON.

Phase 1: `src/lib/url-safety.ts` (36 unit tests, written first,
including the whitespace, control-character and backslash tricks) and
the render guards in `CardGrid` and `Hero` (component tests that failed
first). A `javascript:` Hero link and an external CardGrid image are
no longer rendered, whatever is stored.

## The problem

Two block props are URLs that are rendered without any check:

- `CardGrid` renders `<img src={card.imageUrl}>`. Browsers don't run
  script from an `img src`, so this isn't XSS. But any editor can make
  a public page load images from any server. That server then sees
  visitors' IPs and can swap the image later. Because of it, the CSP
  has to allow `img-src https:`, which means any HTTPS origin.
- `Hero` renders `<a href={ctaHref}>`. Here, `javascript:alert(1)` **does**
  run, in the visitor's session, when they click the button. The CSP
  doesn't stop it, because `script-src` allows `'unsafe-inline'`
  (needed by Next, see #7). Writing blocks takes `pages:edit`, so this
  is stored XSS by an editor against visitors and other admins viewing
  the public page. That's new finding **#9**, rated Medium, and it's
  fixed in the same change because it uses the same mechanism.

Block validation ([BLOCK_VALIDATION_PLAN.md](BLOCK_VALIDATION_PLAN.md))
checks types, but both props are only `{ "type": "string" }`.

## Decisions

- **Allowed image URLs:** a path on this site (starts with `/`, not
  `//`), or `https://<anything>.public.blob.vercel-storage.com/...`,
  which is where Media uploads live
  ([MEDIA_PLAN.md](MEDIA_PLAN.md)). No config is needed. The trade-off,
  agreed: the pattern matches every Vercel Blob store, not only ours.
  Pinning to our store would need its host in an env var, and images
  would break wherever that was missing.
- **Allowed link URLs:** a path on this site (`/...`, not `//`), an
  in-page anchor (`#...`), or an absolute `http:`, `https:` or
  `mailto:` URL. Everything else is rejected, including `javascript:`,
  `data:`, `vbscript:`, protocol-relative `//host`, and anything with
  leading or trailing whitespace or control characters. Browsers strip
  those before reading the scheme, which is a classic way around naive
  checks.
- **Enforced in two places.**
  - **On write:** two custom Ajv formats, `image-url` and `link-url`,
    so a bad URL is rejected by the same block validation that already
    runs on every write. The editor sees the reason through the form
    errors from [FORM_ERRORS_PLAN.md](FORM_ERRORS_PLAN.md).
  - **On render:** the components drop a URL that fails the same
    check. This covers data written before this change, and any
    schema that leaves out the format.
- **Existing databases get the formats through a Prisma migration**
  that updates the two component schemas. The seed only creates
  components (`update: {}`) and isn't run on deploy. A migration is, by
  `prisma migrate deploy`, so production picks it up automatically.

## How this relates to what already exists

- `src/lib/block-validation.ts` keeps its shape. It registers the two
  formats on its Ajv instance. Strict mode rejects unknown formats, so
  a typo such as `format: "image-uri"` fails at compile time rather
  than validating nothing.
- `CardGrid` and `Hero` stay Server Components with the same props.
- `src/lib/security-headers.ts`: `img-src` changes from
  `'self' data: blob: https:` to
  `'self' data: blob: https://*.public.blob.vercel-storage.com`. The
  admin media grid shows Blob URLs, so it stays covered.
- Collections have no URL fields today. Their `blocks` fields go
  through the same block validation, so they're covered too.

## 1. `src/lib/url-safety.ts`

```ts
/** Media uploads live on Vercel Blob (docs/MEDIA_PLAN.md). */
export const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

/** A path on this site, or an https URL on Vercel Blob. */
export function isAllowedImageUrl(url: string): boolean;

/** A path on this site, a #anchor, or an http(s)/mailto URL. */
export function isSafeLinkUrl(url: string): boolean;
```

Both use pure string and `URL` checks with no I/O, so they're usable at
render time. Unit tests are written first and cover the attack strings:
`javascript:`, mixed case, `\tjavascript:`, `//evil.com`,
`/\evil.com`, `https://evil.com/x.public.blob.vercel-storage.com`,
`https://public.blob.vercel-storage.com.evil.com`, `http://` Blob URLs
and `data:`.

## 2. Validation formats and schemas

- `ajv.addFormat("image-url", isAllowedImageUrl)` and
  `ajv.addFormat("link-url", isSafeLinkUrl)` in `block-validation.ts`.
- The migration (`prisma migrate dev --create-only --name
block_url_formats`) is SQL using `jsonb_set`. It adds
  `"format": "image-url"` at
  `properties.cards.items.properties.imageUrl` for `card-grid`, and
  `"format": "link-url"` at `properties.ctaHref` for `hero`. Each
  update applies only where that path exists, so a database whose
  schemas were edited by hand isn't broken.
- `prisma/seed.ts`: the same formats are added to the `create`
  schemas, so a fresh database matches.

## 3. Render guard

```tsx
{card.imageUrl && isAllowedImageUrl(card.imageUrl) && <img ... />}
{ctaLabel && ctaHref && isSafeLinkUrl(ctaHref) && <a ...>}
```

## 4. Phased build order

1. **Checks and render guard:** `url-safety.ts`, then the component
   tests showing that `CardGrid` drops an external image and `Hero`
   drops a `javascript:` link (each failing first). This closes #9 on
   the public site.
2. **Validation on write:** Ajv formats (unit tests), migration and
   seed, an integration test that `assertValidBlock` rejects a bad URL
   against the migrated test database, and a Playwright test that adding
   a Hero with `javascript:` shows the error and keeps the JSON. Audit
   dev and production block data for URLs the new rules would reject
   before merging.
3. **CSP and docs:** narrow `img-src` (unit test first). Check that the
   e2e CSP test still passes, and check production after deploy. Then
   mark #8 and #9 fixed.

## Open questions

- **`next/image`:** the review suggested it for validation and
  optimization. Its `remotePatterns` would duplicate this allow-list,
  and the optimizer adds cost per image on Vercel. Not needed for
  safety. Revisit if image performance matters.
- **Pinning to our own Blob store:** possible later with a
  `BLOB_STORE_HOST` env var, if the shared-suffix trade-off stops being
  acceptable.
