# Site Preview — Design Plan

Goal: "Preview" in the admin opens the draft **on the real site**, with
its theme, nav and footer, instead of the CMS's raw render. It works
for pages, and for collection documents that a site shows inside its
pages (the portfolio's projects).

**Status: done (2026-12-07). All 3 phases complete.**

Phase 3 (2026-12-07): the Preview button.

- `GET /admin/sites/<site>/preview?page=<id>` (or
  `?collection=<slug>&id=<id>`), `src/sites/preview-route.ts`: checks
  `pages:edit` or the collection's `update` access. It then redirects to
  `<domain>/api/draft?token=...` with a link minted on the click
  (`previewUrl`, `src/sites/preview-link.ts`, 10 minutes). For a page
  on a site without a domain or a secret, it redirects to the CMS's own
  `?draft=1` render instead.
- Site configs gain `preview` (collection → path), and gerardyabut has
  `{ projects: () => "/" }`. The document editor shows Preview (and
  "Preview draft" in its banner) only for those collections, and only
  when the site is ready (`sitePreviewReady`: a domain and a secret).
  The page editor's Preview and "Preview draft" use the route.
- Env: `.env.example` in both apps, and docs/INSTALLATION.md §11 for
  the secrets on Vercel.
- Tests written first and failing: `preview-link.test.ts` (3) and
  `preview-route.int.test.ts` (6). An editor gets a verifiable link to
  the page, home at /, and a project at its site path. A viewer gets 403. A collection the site doesn't preview, an unknown id or no target
  gets 404, and no secret falls back to the CMS render. `pages.spec.ts`
  "Preview draft" now goes through the route (no secret in e2e, so the
  fallback).
- Real check, in a browser: the CMS (test DB, local secret,
  gerardyabut's domain temporarily `http://localhost:4002`) and the site.
  An editor logged in and clicked "Preview draft" on a temporary page
  with a newer draft. The site opened at the page with the drafted
  heading and the preview bar, while a separate visitor saw the
  published heading. "Exit preview" brought the published heading back.
  The domain, page and scripts were removed afterwards.

Phase 2 (2026-12-07): Draft Mode on the site (`apps/gerardyabut`).

- `GET /api/draft?token=` checks the link (`previewTarget`,
  `src/lib/preview.ts`) against `CMS_PREVIEW_SECRET` and `CMS_SITE`,
  turns Draft Mode on and redirects to the link's path. Otherwise it
  answers 401 and sets no cookie.
- `POST /api/draft/exit` turns it off and goes back to the page the
  visitor came from, when that's on this site (`exitPath`), else home.
- `getPage(slug, { draft })` reads the draft endpoint with the secret
  and `cache: "no-store"`. Without a secret it reads the published
  page. Both page routes pass `draftMode().isEnabled`, and the layout
  shows `PreviewBar` with "Exit preview" in Draft Mode.
- Tests written first and failing: `cms.test.ts` (2), `preview.test.ts`
  (5) and `PreviewBar.test.tsx` (1).
- Real check: the CMS and the site ran locally with a shared secret,
  using a temporary published page with a newer draft. The public page
  showed the published heading, and a bad link got 401. A signed link
  redirected (307) to the page, which then showed the draft heading and
  the bar. Exit redirected (303) back, and the published heading
  returned.

Phase 1 (2026-12-07): signing and the draft API.

- `packages/preview` (`@custom-cms/preview`): `signPreview`,
  `verifyPreview`, `safePreviewPath` and `constantTimeEqual`, on Web
  Crypto. 8 unit tests, written first and failing.
- `GET /api/v1/sites/<site>/preview/pages/<slug>`
  (`src/sites/preview-api.ts`): the secret comes from
  `PREVIEW_SECRET_<SITE>` (`previewSecretEnv`), it's checked in
  constant time, and every answer is `no-store`. A page's newest draft
  is served from its snapshot (`snapshotBlocks`), otherwise its rows.
- `resolvePageBlocks({ preview: true })`: related documents in any
  status except archived, each as its newest draft when it has one.
- `preview-api.int.test.ts` (5 tests, failed first): 401 for a missing
  or wrong secret and for a site without one; a draft page's snapshot
  without hidden blocks; a draft project resolved from its draft; rows
  when there's no draft, with archived projects left out; 404.
- Real check: the CMS running on the test database with a local secret.
  The endpoint returned 401 with no secret and with a wrong one, and
  200 with `cache-control: no-store` and the page's blocks with the
  right one.

Builds on
[ADMIN_UI_PLAN.md](ADMIN_UI_PLAN.md) §5 (done): drafts are `Version`
snapshots, and the CMS already previews a page's newest draft at
`/sites/<site>/<slug>?draft=1`.

## The core constraint

Drafts must never be public. Today that holds because the public API
only returns published rows. A preview on the site means the site's
server has to read drafts from the CMS, and the visitor's browser has to
be marked as "previewing". Neither the draft API nor the preview switch
can be open to anyone who finds the URL.

So there are two secrets:

- **Server to server:** the site reads drafts with a per-site secret,
  sent as a bearer token. The secret lives only in the CMS's and the
  site's environment, never in a URL or the browser.
- **Browser to site:** the CMS hands the editor's browser a signed,
  short-lived link (HMAC with the same secret, 10 minutes). The site
  checks it, turns on Next.js Draft Mode (a cookie only this build can
  set) and redirects to the page. The link is minted when "Preview" is
  clicked, after the CMS has checked the editor's permission.

## Decisions

- **Next.js Draft Mode on the site** (`draftMode()` from
  `next/headers`), as its docs recommend for a headless CMS with a
  separate draft endpoint. Draft Mode skips every cache for that
  browser, so visitors keep the cached published page.
- **A separate draft endpoint**, not a flag on the public one:
  `GET /api/v1/sites/<site>/preview/pages/<slug>`. The public handlers
  stay "published only, no auth" exactly as CLAUDE.md describes, and the
  new one fails closed (401) without the right secret.
- **One secret per site**, so a leaked secret exposes one site's drafts.
  The CMS reads it from `PREVIEW_SECRET_<SITE>` (`PREVIEW_SECRET_GERARDYABUT`),
  the site from `CMS_PREVIEW_SECRET`. A site without one keeps the
  CMS's raw preview, as today.
- **Collection drafts show inside pages.** In preview, a page's
  relationships resolve to each document's newest draft (or its live
  data), including documents not yet published. Posts have no page on
  the portfolio, so they get no preview button. A site says which
  collections it shows, and where, in its config.

## How this relates to what already exists

- `apps/cms/src/app/sites/[site]/[slug]/page.tsx` (`?draft=1`) stays as
  the fallback when a site has no domain or no preview secret.
- `resolvePageBlocks` (`src/sites/resolve.ts`) gains a `preview` option.
  Without it, nothing changes.
- `apps/gerardyabut/src/lib/cms.ts` `getPage` reads the draft endpoint
  when Draft Mode is on. Everything else on the site is untouched.
- No schema change and no migration.

## 1. Signed links: `packages/preview`

A small workspace package, `@custom-cms/preview`, used by both apps so
they agree on the format. Web Crypto only, so it runs anywhere.

```ts
signPreview(secret, { site, path, exp }): Promise<string>; // "<payload>.<sig>"
verifyPreview(secret, token, { site, now }): Promise<{ path } | null>;
safePreviewPath(path): string | null; // "/x" only: no "//", no scheme
```

The payload is base64url JSON. Verification compares signatures in
constant time and rejects an expired token, another site's token, and
any path that isn't a plain same-site path (no open redirect).

## 2. The draft API (CMS)

`GET /api/v1/sites/<site>/preview/pages/<slug>`, with
`Authorization: Bearer <PREVIEW_SECRET_<SITE>>`:

- 401 without the secret, or when the site has none configured
  (compared in constant time).
- The page in any status. Its newest draft's snapshot when there is
  one (title, slug, SEO and blocks), else its rows. Hidden blocks are
  left out.
- Blocks resolved with `preview: true`: related documents of any status
  on the same site, each shown as its newest draft if it has one.
- `Cache-Control: no-store`, through `apiSuccess`/`apiError`.

## 3. Draft Mode on the site

- `GET /api/draft?token=...`: verifies the token (§1) with
  `CMS_PREVIEW_SECRET` and `CMS_SITE`, enables Draft Mode, redirects to
  the token's path. A bad or expired token gets a 401, with no cookie.
- `POST /api/draft/exit`, from an "Exit preview" button: disables Draft
  Mode and goes back to the page.
- `getPage(slug)`: in Draft Mode, fetches the draft endpoint with the
  secret and `cache: "no-store"`.
- A fixed "Previewing a draft" bar with the exit button, shown only in
  Draft Mode.

## 4. The Preview button (CMS)

- New route `GET /admin/sites/<site>/preview?page=<id>` or
  `?collection=<slug>&id=<id>`. It checks the editor's permission
  (`pages:edit`, or the collection's `update` access). Then it mints a
  token and redirects to `https://<domain>/api/draft?token=...`. If the
  site has no domain or no secret, it redirects to the CMS's raw
  preview for pages, or back with nothing for documents.
- Site config gains `preview?: Record<collection, (doc) => path>`. For
  gerardyabut that's `{ projects: () => "/" }`: the home page shows
  projects.
- The page editor's Preview button and the draft banner's "Preview
  draft" link point at this route. The document editor shows Preview
  only for collections in `preview`.

## 5. Testing

- **Unit:** `packages/preview` (round trip, tampered, expired, wrong
  site, unsafe paths). The site's `getPage` picks the draft endpoint in
  Draft Mode (`cms.test.ts`).
- **Integration (CMS):** the draft API returns 401 without or with a
  wrong secret, returns a draft page's newest snapshot, leaves out
  hidden blocks, and resolves a draft project. The preview route
  refuses a viewer and mints a verifiable token for an editor.
- **Real check:** the CMS and the site run locally with a secret, a
  page and a project get drafts, and Preview shows both on the site
  while the public page stays unchanged.

## 6. Phased build order

1. **Signing and the draft API.** `packages/preview`, the draft
   endpoint, and `resolvePageBlocks`' `preview` option.
2. **Draft Mode on the site.** `/api/draft`, the exit route, `getPage`
   and the preview bar.
3. **The Preview button.** The admin preview route, site `preview`
   config, both editors, env docs (`.env.example`, `turbo.json`,
   `docs/INSTALLATION.md`) and the Vercel settings to add.

## Open questions

- **Live preview beside the form**, updating as you type. Possible
  later, on top of the same draft endpoint.
- **Previewing a never-published page's new slug.** The link uses the
  saved slug. A draft that changes the slug previews at the old one
  until it's published.
