# SEO — Design Plan

Goal: every published page tells search engines and link previews what
it is (a title, a description, a share image), the site publishes a
sitemap and a robots file, editors see how a page will look in search
results, and a changed slug no longer breaks old links.

**Status: done (2026-12-07). All 5 phases complete.**

Phase 5 (2026-12-07): redirects.

- Migration `redirects`: the `Redirect` model as in §5, deleted with its
  site (`onDelete: Cascade`; only tests delete Site rows).
- `src/sites/redirects.ts`: `recordPublish` runs inside
  `savePageContent`'s transaction when publishing. A published page's
  address never redirects away, and a page that was live under another
  slug leaves a redirect from the old address. Chains are collapsed
  (whatever led to the old address now leads to the new one), and a
  rename back to an old slug removes the redirect from it. Changes to or
  from `home` leave none, since home lives at `/`. `parseRedirectPath`
  takes plain paths only (no scheme, `//`, query or fragment; a trailing
  slash is dropped).
- Admin: a Redirects page under each site (`sites:settings`, linked in
  the nav's Site group, kept when switching sites) lists them, adds one
  by hand (refused if a published page lives at its "from") and deletes
  them.
- `GET /api/v1/sites/<site>/redirects?path=` answers `{ to }`, 404 or
  400 for a bad path. The portfolio asks it only when a page isn't
  found, and follows the answer only if it's a plain path
  (`getRedirect`), with `permanentRedirect` (308).
- Tests written first and failing: `redirects.test.ts` (2),
  `redirects.int.test.ts` (4: chains collapse and the page wins; none for
  a never-live page or home; by hand with refusals; the endpoint's 200,
  404 and 400), `nav.test.ts` (switching keeps Redirects) and the site's
  `cms.test.ts` `getRedirect` (2, including an off-site target ignored).
  `e2e/redirects.spec.ts` (2) renames a live page in the editor and
  reads the redirect from the API and the Redirects page, then adds an
  off-site one (refused), a good one, and deletes it.
- Checked for real: with the CMS and the portfolio against the test
  database, the portfolio answered an e2e-renamed page's old address
  with `308` to its new one, and an unknown address with `404`.

Phase 4 (2026-12-07): the search-result preview.

- `src/fields/search-preview.ts`: `searchPreview` (address, title through
  the site's pattern, first filled-in description, the site's default
  last) and `clip`, both pure. `SearchPreview` and `LengthCounter`
  (`src/fields/editor/`) follow the form through `useFormInput`, an
  `input` listener on the enclosing form read a tick later (so a slug
  following its title has settled). No field control changed shape.
- **Deviation from §4's names:** the counter hint is
  `admin.recommendedLength` (60 on the SEO title, 160 on the
  description), since `maxLength` already means an enforced limit on
  text fields. The preview goes in through a `tabHeaders` prop on
  `FieldLayout`, not an `admin.tabHeader` on fields, since field configs
  are plain data and can't hold a component.
- `src/components/admin/seo-tab.tsx` adds the preview to any edit view
  whose fields include `seoTitle`: the page editor, and new and existing
  posts. The site's details come from `searchPreviewSite` (domain,
  pattern, default description, home title). A post's excerpt stands in
  for its description. Until the blog plan gives posts pages, their
  previewed address is `/posts/<slug>`.
- Tests written first and failing: `search-preview.test.ts` (5) and
  `SearchPreview.test.tsx` (2: the preview follows typing in the title
  and slug, the counter warns past its limit). `pages.spec.ts` "editor
  sets a page's SEO fields" now checks the preview shows the page's
  address, title and description and the counter reads `12 / 60`, in a
  real browser against the test database.

Phase 3 (2026-12-07): sitemap and robots.

- `apps/gerardyabut/src/lib/sitemap.ts`: `sitemapEntries` (every
  published page on the site's domain, home at `/`, `lastModified` from
  `updatedAt`), `robotsRules` and `isProduction`. `app/sitemap.ts` and
  `app/robots.ts` fetch and call them, after `connection()` so they're
  built per request rather than at build time, when the CMS may not be
  reachable. `listPages()` in `src/lib/cms.ts` pages through the list
  100 at a time.
- **Beyond §3:** the sitemap also leaves out pages whose canonical URL
  points elsewhere (their main copy isn't here), and production's
  robots.txt disallows `/api/` (the Draft Mode routes).
- **Deviation:** the pages list endpoint is unchanged. It already
  returns whole rows, `noindex`, `canonical` and `updatedAt` included,
  so there was nothing to pin.
- Tests written first and failing: `sitemap.test.ts` (6) and
  `cms.test.ts` "pages through the list" (two requests for 101 pages).
  The site's e2e spec checks both files are served.
- Checked for real against the test database with the site's domain set:
  robots.txt allowed `/`, disallowed `/api/` and named
  `https://gerard.example/sitemap.xml`. The sitemap listed 45 of the 50
  published pages; the five left out were exactly the `noindex` ones
  (a temporary one and four from e2e runs), and a temporary draft wasn't
  there. Data restored afterwards.

Phase 2 (2026-12-07): site defaults and the site's metadata.

- `src/sites/settings-fields.ts`: `siteSeoFields` (title pattern,
  default description, default share image) and `settingsFields(site)`,
  the site's own settings then these. In a module of their own so
  `src/lib/references.ts` reads them without an import cycle. Every site
  now has settings, so the settings page shows them to anyone with
  `sites:settings`, under "Search and sharing" in the same form, and the
  nav no longer needs `hasSettings`.
- `validateSiteSettings` checks the title pattern holds `%s` exactly
  once (a `superRefine`, since fields have no custom rules).
  `saveSiteSettings` checks images exist inside its transaction.
  `findReferrers` scans each site's settings, so an image used as a
  site's default share image can't be deleted ("used by Site "x"
  settings"). The site endpoint resolves `seoDefaultImage`.
- `apps/gerardyabut/src/lib/seo.ts`: `siteMetadata` (base URL from the
  domain, title pattern, default description) for the layout, and
  `pageMetadata` for both page routes: title, description, canonical,
  Open Graph, Twitter card and `noindex` (always in Draft Mode).
  **Clarification of §3:** the home page uses its SEO title whole when
  it has one, else the site's default title ("name, role"), never its
  CMS title ("Home"). Canonical and `og:url` are left out without a
  domain, since relative addresses need it as their base.
- Tests written first and failing: `settings.test.ts` (fields on every
  site, `%s` once), `settings.int.test.ts` (missing default image
  refused), `media.int.test.ts` (site settings referrer),
  `api.int.test.ts` (default image resolved), and in the site
  `seo.test.ts` (10: fallbacks, canonical, cards, robots, home).
- Checked for real: the CMS and the site against the test database, with
  a temporary published page (description, share image, noindex) and
  site defaults (pattern `%s · GY`). The page rendered `<title>SEO
Check · GY</title>`, `robots noindex`, the canonical and `og:url` on
  the domain, `og:image` with its alt and a large Twitter card; the home
  page fell back to the site's default description. The data was
  restored afterwards.

Phase 1 (2026-12-07): the SEO fields.

- `src/fields/seo.ts` holds the five fields (`as const`, so typed data
  is inferred). The page form ends with them, and posts spread them into
  their fields. **Deviation from §1:** a spread, not a `seo: true` flag
  on the collection config. A flag would have meant routing every reader
  of `config.fields` (form, validation, versions, references, content
  check) through a helper; the spread needs none of that, and the
  collection's type still says what it holds.
- Migration `page_seo_fields`: `Page.seoImageId` (a foreign key to
  `Media`, `onDelete: Restrict`), `noindex` and `canonical`. On save
  (`src/sites/page-save.ts`), the SEO fields are validated with the
  same Zod schema as a collection's (the canonical URL's format, drafts
  too), and the share image's existence is checked before the write, so
  a missing image is a form error rather than a foreign key error.
  Version snapshots carry all five.
- Deleting an image a page shares is refused by name ("used by Page "x"
  (share image)"): `findReferrers` gains a `page` referrer.
- The public and draft page APIs answer `seoImage` resolved
  (`src/sites/page-seo.ts`) and leave `seoImageId` out. **Deviation:**
  the image is the existing `ResolvedImage` shape (id, url, alt,
  filename, mimeType, size). Media has no width or height to give.
  Drafts saved before these fields existed keep the rows' values.
- Tests written first and failing: `seo.test.ts` (4),
  `page-form.test.ts` (new fields read), `page-save.int.test.ts` (saved
  to row and version; a missing image and a `javascript:` canonical
  refused, in a draft too), `media.int.test.ts` (a shared image can't
  be deleted), `api.int.test.ts` and `preview-api.int.test.ts` (the
  image resolved). `pages.spec.ts` "editor sets a page's SEO fields"
  fills the SEO tab, sees a bad canonical refused, publishes and reads
  the fields back from the public API. Post forms now hold an "SEO
  title", so the e2e specs find the title box by its exact name.

Blog pages on the site (`/blog`, `/blog/<slug>`) are a separate plan
that follows this one. This plan gives posts their SEO fields so that
plan only has to render them.

## Context: what exists today

- Pages already have `seoTitle` and `seoDesc` (columns on `Page`, an
  SEO tab in the page editor, `src/sites/page-fields.ts`), and the
  public page API returns them. Nothing on the site reads them.
- The portfolio site (`apps/gerardyabut`) sets metadata in two places:
  the layout (a title template from the site's name and role) and
  `[slug]/page.tsx` (the page title). The home page sets nothing of its
  own. There is no Open Graph or Twitter card data, no canonical URL,
  no `sitemap.xml` and no `robots.txt`.
- Posts have no SEO fields. Projects have no page of their own on the
  site (they show inside blocks), so they don't need any.
- A slug change takes the old address straight to a 404.

## Decisions

1. **One set of SEO fields, the same names everywhere.** Pages and any
   collection that opts in get the same five fields: `seoTitle`,
   `seoDesc`, `seoImage`, `noindex`, `canonical`. A frontend builds
   metadata from one shape whether it got a page or a post.
2. **Pages keep columns; collections keep their data.** The page's new
   fields are columns next to the two that exist (an additive
   migration, no data rewrite). A collection's are ordinary fields in
   its `Document.data`, appended by a `seo: true` flag on the
   collection config. No new `Seo` table.
3. **Site-wide defaults live in site settings**, on a built-in SEO tab
   every site gets (not declared by each library): a title template, a
   default description and a default share image.
4. **The frontend builds its metadata itself**, in
   `apps/gerardyabut/src/lib/seo.ts`. It's one site today; per
   docs/MONOREPO_PLAN.md a shared package waits for a second site.
5. **Redirects are rows, created automatically** when a published
   page's slug changes, and served by a public endpoint. The site asks
   that endpoint only when a page isn't found, so a normal page view
   costs nothing extra.

## 1. The SEO fields

`src/fields/seo.ts`:

```ts
export const seoFields: Field[] = [
  {
    name: "seoTitle",
    type: "text",
    label: "SEO title",
    admin: { tab: "SEO", description: "..." },
  },
  {
    name: "seoDesc",
    type: "textarea",
    label: "SEO description",
    admin: { tab: "SEO", description: "..." },
  },
  {
    name: "seoImage",
    type: "upload",
    label: "Share image",
    admin: {
      tab: "SEO",
      description:
        "Shown when the link is shared. 1200 × 630 works everywhere.",
    },
  },
  {
    name: "noindex",
    type: "boolean",
    label: "Hide from search engines",
    admin: { tab: "SEO" },
  },
  {
    name: "canonical",
    type: "text",
    label: "Canonical URL",
    format: "link-url",
    admin: {
      tab: "SEO",
      description: "Only if this content's main copy lives at another address.",
    },
  },
];
```

- `pageFields()` replaces its two SEO fields with `seoFields`.
- `CollectionConfig` gains `seo?: boolean`. When true,
  `collectionFields(config)` appends `seoFields`; the form,
  validation, versions and content check all read fields through it.
  Posts set `seo: true`.
- `Page` gains `seoImage String?` (a Media id, checked like an upload
  field on save), `noindex Boolean @default(false)` and
  `canonical String?`. Page version snapshots carry all five (older
  snapshots without them load as empty).
- Public and draft page responses resolve `seoImage` to
  `{ url, alt, width, height }` like an upload inside a block; a
  collection's `seoImage` resolves with `?populate=seoImage`, which
  already works for upload fields.

Fallbacks, applied by the frontend (§3), not stored:

| Field       | Page                      | Post                                 |
| ----------- | ------------------------- | ------------------------------------ |
| title       | `seoTitle` → `title`      | `seoTitle` → `title`                 |
| description | `seoDesc` → site default  | `seoDesc` → `excerpt` → site default |
| image       | `seoImage` → site default | `seoImage` → `cover` → site default  |

## 2. Site-wide SEO settings

`src/sites/settings.ts` validates against
`settingsFields(site) = [...(site.settings ?? []), ...siteSeoFields]`,
so every site has settings now (the "has no settings" error goes).

```ts
export const siteSeoFields: Field[] = [
  {
    name: "seoTitleTemplate",
    type: "text",
    label: "Title pattern",
    admin: {
      tab: "SEO",
      description: "%s is the page's title, e.g. %s | Gerard Yabut.",
    },
  },
  {
    name: "seoDefaultDesc",
    type: "textarea",
    label: "Default description",
    admin: { tab: "SEO" },
  },
  {
    name: "seoDefaultImage",
    type: "upload",
    label: "Default share image",
    admin: { tab: "SEO" },
  },
];
```

The site endpoint (`GET /api/v1/sites/<site>`) resolves
`seoDefaultImage` like the page's `seoImage`. `seoTitleTemplate` must
contain `%s` once (a `refine` on the field's schema).

## 3. The site's metadata

`apps/gerardyabut/src/lib/seo.ts`, pure and unit-tested:

```ts
export function pageMetadata(
  content: SeoContent, // seoTitle, seoDesc, seoImage, noindex, canonical, title, ...
  site: CmsSite, // settings (with the SEO defaults) and domain
  path: string, // "/" or "/about"
): Metadata;
```

It returns `title`, `description`, `alternates.canonical` (the
`canonical` field, else `domain + path`), `openGraph` (title,
description, url, siteName, image with size and alt, `type: website`)
and `twitter` (`summary_large_image` with an image, `summary`
without), and `robots: { index: false }` for `noindex`.

- The layout sets `metadataBase` from the site's `domain` and the
  title template from `seoTitleTemplate` (falling back to today's
  `%s | <name>`).
- `page.tsx` (home) and `[slug]/page.tsx` call `pageMetadata`. The home
  page's title is used as the whole title (`title.absolute`), not
  through the template.
- Draft Mode metadata comes from the draft, like the content, and is
  always `noindex`.

### Sitemap and robots

- `app/sitemap.ts`: every published page except `noindex` ones, from
  the pages list endpoint (page through it 100 at a time), with
  `lastModified` from `updatedAt`. Home is `/`. The blog plan adds
  posts.
- `app/robots.ts`: on production (`VERCEL_ENV === "production"`, or no
  `VERCEL_ENV` outside Vercel), allow all and point at the sitemap;
  everywhere else, disallow all, so preview deployments stay out of
  search results.
- Both need absolute URLs, so both use the site's `domain`. With no
  domain set, the sitemap is empty and robots has no `Sitemap:` line
  (both log a warning), since a sitemap can't hold relative URLs.
- The pages list endpoint gains `noindex` and `updatedAt` in its items
  (it returns whole rows today; this pins them in its select).

## 4. Search-result preview in the editor

At the top of the SEO tab, a `SearchPreview` client component shows a
mock search result: the site's domain and path, the title (through the
site's title pattern) and the description, using the fallbacks from
§1 as the user types. Under the title and description fields, a
counter (`42 / 60`, `120 / 160`) turns to a warning colour past the
limit. These are hints: nothing is refused for length.

Mechanism: fields gain an optional `admin.maxLength` hint that the
text and textarea controls show as a counter, and the form gains an
optional `admin.tabHeader` slot per tab, where pages and SEO-enabled
collections put `SearchPreview`. It reads the form's current values
with an `input` listener on the form, so no field control changes
shape.

## 5. Redirects

```prisma
model Redirect {
  id        String   @id @default(cuid())
  siteId    String
  site      Site     @relation(fields: [siteId], references: [id])
  from      String   // a path: "/old-slug"
  to        String   // a path: "/new-slug"
  createdAt DateTime @default(now())

  @@unique([siteId, from])
}
```

- **Created on publish.** When a page that was published under one
  slug is published under another (`savePage` with `_intent: publish`,
  or publishing a draft that changed the slug), a redirect from the old
  path to the new one is written in the same transaction.
- **No chains, no loops.** Existing redirects pointing at the old path
  are rewritten to point at the new one. A redirect whose `from` is now
  a live page's path is deleted (the page wins). A redirect never
  points at itself.
- **Admin:** a Redirects page under the site (`sites:settings`
  permission): the list, delete, and add one by hand (paths checked
  with `safePreviewPath`'s rules: one leading `/`, no `//`, no scheme).
- **Public endpoint:** `GET /api/v1/sites/<site>/redirects?path=/old`
  answers `{ data: { to } }` or 404. Paths only, so it can't be used
  as an open redirect to another domain.
- **The site:** when `getPage` returns null, `[slug]/page.tsx` asks
  the endpoint and calls `permanentRedirect(to)`; otherwise
  `notFound()`. Cached like other fetches (60 seconds).
- Deleting a page leaves its redirects alone (someone may re-create
  the page); the admin list is where they're cleaned up.
- Collection documents get redirects once they have paths on the site
  (the blog plan): it reuses the same table and rules.

## Phased build order

1. **SEO fields.** `seoFields`, the `seo` collection flag (posts), the
   page migration, page save and snapshots, `seoImage` resolved in the
   page APIs, content check. Tests first: `seo.test.ts` (fields
   appended, validation), `page-save.int.test.ts` (new columns saved,
   bad media id refused), `api.int.test.ts` (resolved image).
2. **Site defaults and the site's metadata.** `siteSeoFields` on every
   site's settings, the site endpoint resolving the default image,
   `seo.ts` in the site and its use in the layout and both page
   routes. Tests first: `settings.test.ts` (template must hold `%s`),
   `apps/gerardyabut/src/lib/seo.test.ts` (fallbacks, canonical,
   noindex, cards).
3. **Sitemap and robots.** `sitemap.ts`, `robots.ts`, the pages list
   pinning `noindex` and `updatedAt`. Tests first: the URL list builder
   and the robots rules as unit tests.
4. **Search-result preview.** `admin.maxLength` counters,
   `admin.tabHeader`, `SearchPreview`. Component tests first, then the
   page editor's e2e spec checks the preview follows typing.
5. **Redirects.** The model and migration, creation on publish, the
   admin page, the public endpoint and the site's fallback. Tests
   first: `redirects.int.test.ts` (created on slug change, chains
   collapsed, a live page beats a redirect), the endpoint's
   int test (404, path only), e2e for the admin page.

## Open questions

- Structured data (JSON-LD `Person` on the home page, `Article` on
  posts): cheap to add once blog pages exist; left for that plan.
- A per-page Open Graph image generated from the title
  (`opengraph-image.tsx`) as the last fallback instead of the site
  default: nice, not needed to start.
- Whether projects ever get pages of their own. If they do, they set
  `seo: true` and need nothing else from this plan.
