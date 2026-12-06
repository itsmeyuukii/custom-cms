# Multi-Site — Design Plan

Goal: one CMS (`apps/cms`) holds the content of several frontend apps
(`apps/gerardyabut` first, later `apps/my-website`, ...), each
deployed on its own domain or subdomain. The admin edits one site at a
time, and each frontend reads only its own content from the public API.

**Status: done (2026-12-06). All 5 phases complete.**

**Renamed (2026-12-06):** the `my-portfolio` site is now `gerardyabut`
(`src/sites/gerardyabut.site.ts`, shown as "Gerard Yabut"); so is its app
folder (`apps/my-portfolio` → `apps/gerardyabut`, the same day). Mentions
of `my-portfolio` as a site below are history. A rename is a code change plus a migration in
the same PR (`UPDATE "Site" SET "slug" = <new> WHERE "slug" = <old>`):
pages and documents point at the site by id, so they follow the row,
and without the migration `check:content` fails the build on the old
row as an orphaned site.

Phase 5 (2026-12-06): the legacy aliases are gone. The four unscoped
route files (`src/app/api/v1/pages/...`, `src/app/api/v1/[collection]/...`)
and `LEGACY_API_SITE` were deleted, so every read names its site.
`e2e/rate-limit.spec.ts` and `e2e/security-headers.spec.ts` moved to
`/api/v1/sites/my-portfolio/pages`. Test written first and failing
against the phase 4 build: "the unscoped API no longer answers" in
`e2e/sites.spec.ts` (`/api/v1/pages` answered 200); it passes once
the routes are gone, and `/api/v1/sites/my-portfolio/posts` still
answers. §7's deployment setup went into `INSTALLATION.md` §11, and
MONOREPO_PLAN.md §4's "Adding a new site" now starts with a
`*.site.ts`. **Deviation, agreed:** creating and configuring the
`apps/gerardyabut` Vercel project (env vars, Ignored Build Step,
Deployment Protection) is left to the user, since it changes an
outward-facing account. Dropping the aliases before that is safe because the
portfolio app doesn't call the CMS yet (it still renders
`portfolio-data.ts`), so nothing live depended on them.

Phase 4 (2026-12-06): `checkStoredContent` (`src/lib/content-check.ts`,
run by `npm run check:content` in every build) takes the site registry
(injectable for tests) and adds two failures: a `Site` row whose slug
isn't registered (a new `kind: "site"` problem, "its pages and
documents are orphaned"), and a document in a collection its site
doesn't have (`Collection "categories" is not on site "<slug>"`). A
document on an orphaned site isn't checked against it, since the site
is already reported. `prisma/check-content.ts` prints the new kind.
Tests written first, failing (2 of 8) against the old code: "reports a
site that's no longer in code" and "reports a document in a collection
its site doesn't have" in `content-check.int.test.ts`. Real runs of
`npm run check:content`: the dev database passed; `custom_cms_test`
reported its `e2e-site` row as orphaned, and passed with
`CMS_E2E_SITE=1` (PROJECT_PLAN §7 gotcha). CI's build runs the check
after the integration tests (which delete their sites) and before e2e,
so it never sees `e2e-site`.

Phase 3 (2026-12-06): the public API names the site. The four handlers
(`pagesListResponse`, `pageResponse`, `documentsListResponse`,
`documentResponse`) moved into `src/sites/api.ts`, taking the site slug
(and, for tests, the registries); `/api/v1/sites/[site]/pages[/[slug]]`
and `/api/v1/sites/[site]/[collection][/[slug]]` pass it from the path,
and the legacy unscoped routes pass `LEGACY_API_SITE`. Unknown site:
`404 SITE_NOT_FOUND`; a collection the site lacks: `404
COLLECTION_NOT_FOUND`, the same body as an unknown one. A registered
site with no row answers empty lists and 404s without creating one. The
CMS's own render moved from `/[slug]` to `/sites/[site]/[slug]` (any
registered site), and a page's "View live" falls back to it when the
site has no domain. `apps/gerardyabut`'s `getPage` builds
`/api/v1/sites/<CMS_SITE>/pages/<slug>` and throws if `CMS_SITE` or
`CMS_API_URL` is missing (`.env.example` has both). Nothing calls
`getPage` yet (the portfolio still renders `portfolio-data.ts`), so the
deployed frontend can't break on this; `CMS_SITE=my-portfolio` must be
set on its Vercel project before it does, which phase 5 covers. Tests
written first and failing: `src/sites/api.int.test.ts` (9 tests, missing
module), the new "a published page is served under its own site only"
in `e2e/sites.spec.ts` and the moved render path in `e2e/pages.spec.ts`
(both against the phase 2 build). Real requests, from that e2e test on
a production build against `custom_cms_test`: an `e2e-site` page
published through the admin answered 200 at
`/api/v1/sites/e2e-site/pages/<slug>` and `/sites/e2e-site/<slug>`, and
404 at `/api/v1/sites/my-portfolio/pages/<slug>`, the legacy
`/api/v1/pages/<slug>`, `/api/v1/sites/nope/...` and
`/sites/my-portfolio/<slug>`. Results: unit 253, integration 85, e2e
(chromium) 43 passed with 1 skipped (real Blob upload).

Phase 2 (2026-12-06): the admin edits one site at a time. Pages moved to
`src/app/admin/sites/[site]/pages/` and collections to
`src/app/admin/sites/[site]/c/[collection]/`; `/admin/sites/[site]`
redirects to its pages. `requireSite` and `requireSiteCollection`
(`src/sites/admin.ts`) 404 an unknown site or a collection the site
doesn't have, and the `[id]` pages look the record up within the URL's
site, so another site's record is a 404 too. Create actions are bound
to the URL's site; the other actions act on the record and use the site
only for the paths they revalidate. `addBlock` also refuses a block the
page's site doesn't allow (`siteBlocks`, `src/sites/registry.ts`), and
the editor only offers those. Paths come from `siteHref` and the
switcher's from `switchSiteHref` (`src/sites/nav.ts`: same section on
the other site, else its pages). The sidebar's `SiteNav`
(`src/app/admin/site-nav.tsx`, a client component reading the site from
the URL) shows the switcher (`Dropdown`, which gained an `anchor`
prop) and the current site's Pages, collections and Settings; outside a
site (dashboard, media, roles, users) it lists the sites instead, and
the dashboard has one card per site. Settings
(`/admin/sites/[site]/settings`) sets the domain through
`parseSiteDomain` (`src/sites/domain.ts`) and `setSiteDomain`, gated on
the new `sites:manage` permission (migration
`20261205185648_sites_manage_permission`, admin only, and in the seed);
`ActionForm` gained `successMessage` for it. Deviation, agreed by the
plan's "use my recommendation" instruction: "View live" is on pages
only, since the CMS doesn't know each frontend's URL for a document; it
links to `<domain>/<slug>` once the domain is set, else to the CMS's
own render for the legacy site, else nowhere (phase 3 moves that
render). `e2e-site` (`src/sites/e2e.site.ts`, posts only) is registered
when the server runs with `CMS_E2E_SITE=1`, which `playwright.config.ts`
sets. Tests written first and failing: `domain.test.ts` and
`nav.test.ts` (missing modules), the `successMessage` case in
`action-form.test.tsx`, and all five tests of the new
`e2e/sites.spec.ts` against the phase 1 build (no such routes). Added
while building: `siteBlocks` unit tests, and an e2e test that replays
the settings action's real fields with an editor's session (500,
domain unchanged; the admin's same request saves). Every e2e spec moved
to the new URLs; the visual baselines for the admin change with the
sidebar and come from CI. Results: unit 253, integration 76, e2e
(chromium) 42 passed with 1 skipped (real Blob upload).

Phase 1 (2026-12-06): the Site model and a scoped data layer, with no
visible change. Sites are defined in `src/sites/` (`define.ts`,
`my-portfolio.site.ts`, `registry.ts` with `siteRegistry`,
`getSiteConfig`, `siteCollection` and `LEGACY_API_SITE`), and
`siteProblems` (`src/sites/check.ts`) checks them in a unit test over
the real registry. `configProblems` now also refuses a collection
slugged `pages` or `sites`. A `site.collections` entry is a plain
string (`collectionRegistry` is typed `Record<string, ...>`, so its
keys don't narrow); the unit check is what catches a typo there.
Migration `20261205184251_multi_site` creates `Site`, inserts
`my-portfolio`, backfills `siteId` on every `Page` and `Document`, makes
it required, and moves the unique keys and the list index to
`(siteId, ...)`; it was written by hand (`migrate diff` for the DDL)
and run first on a copy of the dev database, where `check:content`
passed. `ensureSite` (upsert, on writes) and `findSiteId` (read-only,
`null` before the first write) are in `src/sites/site.ts`, and
`findPublishedPage` / `listPublishedPages` in `src/sites/pages.ts`.
`createPage` and `createDocumentAction` take the site slug bound by the
admin page (`LEGACY_API_SITE` for now); `createDocument` refuses a
collection the site doesn't have. `assertReferencesExist` takes the
writer's `siteId` and reports a target on another site as
`category: Category "<id>" is not on this site` (`missingReferences`
now returns `{ reference, otherSite }`). `listDocuments`,
`relationshipOptions` (`null` site: no options) and unique-field checks
are scoped; `populateDocuments` drops a target on another site.
`findReferrers` stays unscoped, as planned. The admin lists, the
unscoped API and `/[slug]` all use `LEGACY_API_SITE`. Integration tests
make their own sites (`src/test/site-fixtures.ts`). Tests written
first and failing against the old code: the two reserved-slug cases in
`config-check.test.ts`, "lists only the given site's documents" and
"returns null for a target on another site" in `find.int.test.ts` (the
two existing list tests failed too, seeing the other site's document),
and "rejects a target on another site" in `references.int.test.ts`; the
new `src/sites/` tests failed on their missing modules. Real check on a
production build against the migrated dev copy, with a second site
holding a published `home` page and a post with the same slug as one on
`my-portfolio`: `/api/v1/pages/home`, `/api/v1/pages`, `/api/v1/posts`,
`/api/v1/posts/<slug>` and `/home` all returned only `my-portfolio`'s.

## The problem

[MONOREPO_PLAN.md](MONOREPO_PLAN.md) already decided the frontend half:
separate apps, each its own Vercel project and domain, all reading one
CMS. It left the content half open, because with one site there was
nothing to separate. The database still assumes a single site:

- `Page.slug` is globally unique, so two sites can't both have `about`.
- `Document` is unique on `(collection, slug)`, so a `posts/hello` on
  one site blocks it on every other.
- `/api/v1/pages/home` and `/api/v1/posts` have no notion of whose
  home or whose posts. A second frontend would read the first one's
  content.
- The admin lists every page and every document in one pile.

## Decisions

Agreed with the user before writing this:

1. **The concept is called a Site.** Not "app": `apps/` also holds the
   CMS, which is not a site. One site matches one `apps/<name>` folder
   and one Vercel project, but nothing enforces that mapping.
2. **Sites are defined in code**, like blocks and collections
   ([TYPED_CONFIG_PLAN.md](TYPED_CONFIG_PLAN.md)). Adding a site
   already means a new `apps/` folder and a new Vercel project, so it
   is a code change anyway. A `Site` database row exists for foreign
   keys and for the one per-environment setting, its domain. As with
   `Component`, that row is created the first time it's needed.
3. **The admin URL carries the site:** `/admin/sites/my-portfolio/pages`.
   Two tabs can hold different sites, links are bookmarkable, and no
   cookie can steer a save into the wrong site.
4. **The public API names the site in the path:**
   `/api/v1/sites/my-portfolio/pages/home`. It never works the site out
   from `Origin` or `Host`: frontends fetch server-to-server, so there
   is no `Origin`, and both headers are client-controlled anyway. The
   domain is for links, the slug is for data.
5. **Each app gets its own domain or subdomain**, e.g. `cms.example.dev`
   and `example.dev`. Until a domain is bought, each project uses its
   `*.vercel.app` name. The Vercel Hobby plan accepts custom domains,
   so moving later means editing a setting, not changing the design.
6. **Shared, not per-site, for now:** the Media library, users, roles
   and permissions. "Deferred" at the end says when to revisit each.

## How this relates to what already exists

- **Unchanged:** blocks, the field layer, validation, URL safety, RBAC
  permission keys (`posts:edit` stays global: a user who can edit posts
  can edit them on every site), Media, rate limiting (the proxy covers
  everything under `/api/v1`, and the new routes live there).
- **Gains a site:** `Page` and `Document` (and `Block` through its
  page). Every query and write that reads them gets scoped.
- **Moves:** admin content routes go under `/admin/sites/[site]/`. The
  public API gains `/api/v1/sites/[site]/...`, and the old unscoped
  routes stay for one phase as aliases (§5). The CMS's own public page
  render, `/[slug]`, moves to `/sites/[site]/[slug]`.
- **Relationships** ([RELATIONSHIPS_PLAN.md](RELATIONSHIPS_PLAN.md))
  gain one rule: a relationship target must be in the same site.
- **Depends on:** upload references
  ([UPLOAD_REFERENCES_PLAN.md](UPLOAD_REFERENCES_PLAN.md)), which is in
  progress and also edits `src/lib/references.ts`. Phase 1 here starts
  after it lands, so the two don't conflict.
- **Comes before:** the portfolio's own content types (projects,
  experience, skills, site settings) and its new design. Those get
  their own plan and are scoped to `my-portfolio` from day one.

## 1. Site config in code

```ts
// src/sites/define.ts
import type { collectionRegistry } from "@/collections/registry";
import type { blockConfigs } from "@/components/blocks/configs";

export type SiteConfig = {
  slug: string; // URL and API segment: lowercase, digits, hyphens
  name: string; // shown in the switcher
  collections: readonly (keyof typeof collectionRegistry)[];
  blocks?: readonly (keyof typeof blockConfigs)[]; // default: all
};

export function defineSite<const C extends SiteConfig>(config: C): C {
  return config;
}
```

```ts
// src/sites/my-portfolio.site.ts
export const myPortfolio = defineSite({
  slug: "my-portfolio",
  name: "My Portfolio",
  collections: ["posts", "categories"],
});

// src/sites/registry.ts
export const siteRegistry = { "my-portfolio": myPortfolio } as const;
export function getSiteConfig(slug: string): SiteConfig | null;
```

`config-check.ts` gains checks that fail the unit tests:

- Site slugs match `^[a-z0-9]+(-[a-z0-9]+)*$`.
- Each name in `collections` and `blocks` exists in its registry (the
  types already do this; the test guards against casts).
- No collection is slugged `pages` or `sites`. Static API folders of
  those names would shadow it, so the collection's API would silently
  never answer.

## 2. Data model

```prisma
model Site {
  id     String  @id @default(cuid())
  slug   String  @unique // matches SiteConfig.slug
  domain String? // e.g. "https://example.dev"; set per environment in the admin

  pages     Page[]
  documents Document[]

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model Page {
  // ...
  slug   String
  siteId String
  site   Site   @relation(fields: [siteId], references: [id])

  @@unique([siteId, slug])
}

model Document {
  // ...
  siteId String
  site   Site   @relation(fields: [siteId], references: [id])

  @@unique([siteId, collection, slug])
  @@index([siteId, collection, status])
}
```

- **No `onDelete: Cascade` from `Site`.** Removing a site from code
  must not delete its content. The stored-content check (§6) reports
  the orphaned row instead.
- **`name` stays in code**, not in the row, so the switcher can't show
  a stale name.
- **Row creation:** `ensureSite(slug)` upserts the row. It is called by
  every create action and by the domain form. A site with no row yet
  simply lists no content, so read paths never write.

**Migration** (one Prisma migration, SQL written by hand where
`migrate dev` can't infer it):

1. Create `Site` and insert `my-portfolio`. All existing content was
   made for the one frontend that reads it, `apps/gerardyabut`
   (`getPage("home")`).
2. Add `siteId` to `Page` and `Document` as nullable, backfill it with
   that row's id, then make it `NOT NULL`.
3. Replace `Page_slug_key` with `(siteId, slug)` and
   `Document_collection_slug_key` with `(siteId, collection, slug)`.
   Replace the `(collection, status)` index.

`prisma migrate deploy` applies it in the Vercel build as usual. Old
code keeps working against the new schema during the build, because
the new columns aren't read yet and every existing row is filled in.

## 3. Scoped data layer

Every content read and write takes the site, so the routes and actions
built on it can't forget to:

- **Pages:** `createPage(site, input)`, `findPublishedPage(siteId, slug)`.
  `addBlock`, `setPageStatus`, etc. take a page id and act within that
  page's site, so they need no site argument.
- **Collections:** `createDocument(site, collectionSlug, input)` refuses
  a collection that isn't in the site's `collections`.
  `listDocuments(config, { siteId, ... })` and the `[slug]` lookup
  filter on it. `updateDocument(id, ...)` and the other by-id actions
  use the document's own `siteId`.
- **Where the site argument comes from:** create actions get it bound
  from the admin route (`createPage.bind(null, site)`), never from a
  form field. They resolve it through `getSiteConfig` and throw on an
  unknown slug, after the permission check as usual.
- **Relationships:** `assertReferencesExist` also requires the target's
  `siteId` to equal the writing document's. The error says "not on
  this site" rather than "missing". `populateDocuments` filters on
  `siteId` too, as a backstop. `findReferrers`, which powers delete
  protection, stays unscoped: a referrer anywhere blocks the delete.
- **Upload references** need no rule, because Media is shared.

## 4. Admin

**Routes.** Content moves under the site, and shared things stay where
they are:

```
/admin                                  dashboard: one card per site
/admin/sites/[site]                     redirects to its pages
/admin/sites/[site]/pages[/new|/[id]]
/admin/sites/[site]/c/[collection][/new|/[id]]
/admin/sites/[site]/settings            domain (sites:manage)
/admin/media, /admin/roles, /admin/users   unchanged
```

`c/` keeps a collection named `settings` or `pages` from colliding with
static siblings. An unknown site, or a collection not on that site,
gets a 404. `[id]` pages also 404 when the record belongs to another
site, so a URL can't show one site's record under another's switcher.

**Switcher.** The sidebar header becomes a dropdown (the admin theme's
`dropdown.tsx`) listing every site in `siteRegistry`, each a plain link
to the same section on the other site. The section's links below it
(Pages, then that site's collections only) are built from the current
site's config.

**Domain setting.** A new `sites:manage` permission, seeded for the
admin role only, gates the settings form. The value is checked with
`new URL()`, `https:` only (plus `http://localhost` in development),
and stored without a trailing slash. The admin uses it for "View live"
links on pages and documents. Nothing else trusts it.

## 5. Public API

```
GET /api/v1/sites/[site]/pages              list, published only
GET /api/v1/sites/[site]/pages/[slug]
GET /api/v1/sites/[site]/[collection]       ?page ?pageSize ?where ?populate
GET /api/v1/sites/[site]/[collection]/[slug]
```

- The same handlers as today, with `siteId` passed down. Unknown site:
  `404 SITE_NOT_FOUND`. A collection that isn't on that site:
  `404 COLLECTION_NOT_FOUND`, the same as an unknown one, so the API
  doesn't reveal another site's setup.
- **Legacy aliases:** `/api/v1/pages/...` and `/api/v1/[collection]/...`
  kept answering as `my-portfolio` (`LEGACY_API_SITE`) from phase 3
  until phase 5 removed them.
- **`apps/gerardyabut`** reads `CMS_SITE` (e.g. `my-portfolio`)
  alongside `CMS_API_URL` and builds paths from both. It throws at
  startup if either is missing, like `CMS_API_URL` does today.

## 6. Stored-content check

`checkStoredContent` (`npm run check:content`, which runs in every
build) gains these failures:

- A `Site` row whose slug isn't in `siteRegistry`: content has been
  orphaned by removing a site from code.
- A `Document` whose collection isn't in its site's `collections`.

It also validates each document against its collection config, as
today. Collection configs are shared, so that part has no site
dimension.

## 7. Deployment

No code. This section writes down the setup so it isn't relearned (it
also goes into `docs/INSTALLATION.md` when phase 5 lands):

| App                | Local   | Vercel project                   | Domain now → later                             |
| ------------------ | ------- | -------------------------------- | ---------------------------------------------- |
| `apps/cms`         | `:4001` | existing                         | `custom-cms-lyart.vercel.app` → `cms.<domain>` |
| `apps/gerardyabut` | `:4002` | new, root dir `apps/gerardyabut` | `<name>.vercel.app` → `<domain>`               |
| `apps/my-website`  | `:4003` | later                            | later                                          |

- Each project sets **Ignored Build Step** to `npx turbo-ignore`. A
  push then rebuilds only the apps it changed (or whose dependencies
  it changed).
- Frontend env vars: `CMS_API_URL` (the CMS's canonical domain, never
  a guessed `vercel.app` name; see PROJECT_PLAN.md §7) and `CMS_SITE`.
- Turn Deployment Protection off for Production on each public
  frontend (same gotcha as the CMS).
- A custom domain is added under the project's Domains settings. The
  matching `Site.domain` is then updated in the CMS admin.

## 8. Phased build order

Each phase is one PR, test-first per CLAUDE.md, and leaves `main`
working.

1. **Site model and scoped data layer.** §1, §2 and §3. The admin and
   API still use the old URLs and pass `LEGACY_API_SITE` everywhere, so
   there is no visible change, but every query is scoped. Tests:
   - unit: the site config checks
   - int: the same page slug on two sites; a cross-site relationship is
     refused; listing never returns another site's documents
   - run the migration against a copy of real dev data, then
     `check:content`
2. **Admin under `/admin/sites/[site]`.** §4: the route move, the
   switcher, bound create actions, the 404s and the domain form with
   `sites:manage`. Playwright specs move to the new URLs. One new spec
   creates the same page slug on two sites (with a second site that
   exists only in a test config, `e2e-site`) and checks each admin list
   shows only its own.
3. **Site-scoped public API.** §5's new routes. `apps/gerardyabut`
   switches to them, and the CMS's `/[slug]` render moves to
   `/sites/[site]/[slug]`. Verified with real requests: a published
   page on one site 404s under another site's path.
4. **Stored-content check.** §6.
5. **Deploy `apps/gerardyabut` and drop the legacy aliases.** §7: the
   new Vercel project on its `vercel.app` name, reading the new API.
   Once it's live, remove the aliases and update `INSTALLATION.md` and
   MONOREPO_PLAN.md's "Adding a new site" steps (one step is now "add a
   `*.site.ts`").

## Deferred, decided with the user

Each of these was considered and deliberately left out of this plan
(2026-12-06). None blocks a phase above.

- **Per-site permissions: not now.** Every role applies to every site
  while one person edits everything. Limiting a user to some sites
  (a site scope on `UserRole`) gets its own plan when a second editor
  needs it.
- **Media stays shared.** One library, any site can use any image.
  Per-site media would come with per-site permissions, not before.
- **Publishing stays on the 60-second cache.** Frontends keep
  `revalidate: 60`. Instant updates (the CMS calling a site's
  revalidate endpoint with a per-site secret on publish) are a small
  follow-up plan.
- **Draft preview later.** Previewing unpublished content on the real
  frontend needs an authenticated API (MONOREPO_PLAN.md's `ApiKey`
  question) and preview mode in each frontend. The site path makes a
  per-site key a natural fit when it happens.
- **The CMS's own `/sites/[site]/[slug]` render stays** as a raw
  preview and for the e2e tests. Revisit once my-portfolio is deployed.
- **Shared API client when the second site starts.** Extract
  `packages/cms-client` from `apps/gerardyabut/src/lib/cms.ts` when
  `apps/my-website` is scaffolded, not before (answers
  MONOREPO_PLAN.md's open question).

## Open questions

None at the moment.
