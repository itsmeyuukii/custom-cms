# Block Libraries — Design Plan

Goal: turn `apps/gerardyabut`'s hard-coded portfolio sections into CMS
blocks, kept in their own block library separate from the existing
blocks (Hero, Card Grid). A site can use blocks from several libraries
on the same page. The portfolio's projects become a collection and its
nav/footer details become site-wide settings, so the frontend renders
entirely from the CMS.

**Status: done (2026-12-07). All 5 phases complete.**

Phase 5 (2026-12-07): the frontend renders from the CMS.

- **`apps/gerardyabut`:**
  - `src/lib/cms.ts` adds `getSite()` and types `getPage` with the toolkit's
    `StoredBlock`. Both cache for 60 seconds.
  - `layout.tsx` takes the title and the nav and footer
    (`src/components/SiteNav.tsx`, `SiteFooter.tsx`) from the settings.
    Links are checked again with `isSafeLinkUrl`. With no email set,
    the "Hire me" button is left out.
  - `page.tsx` renders `home`, and `[slug]/page.tsx` renders any other page,
    through `src/lib/blocks.tsx` (both libraries' components). `/home`
    redirects to `/`. A missing page is a 404.
  - `globals.css` imports the library's `theme.css`.
  - `portfolio-data.ts` and the old section components are deleted.
- **Deviation (small):** the settings fields moved from
  `gerardyabut.site.ts` into the library as `gerardyabutSettings`, with
  `SiteSettings = DataOf<...>`. The CMS stores what the frontend reads
  as one type, not two copies.
- **`apps/cms/prisma/import-portfolio.ts`:**
  - It writes the settings, three real projects (this CMS, the Tulip
    website rebuild, MSG Homes) and a published `home` page with the five
    portfolio blocks, all validated first.
  - It only creates what's missing. `--overwrite` replaces it.
  - It ends with `checkStoredContent()`.
  - It replaces the plan's "five placeholder projects": real work, with no
    invented stats or email.
- **Tests:** the app has Vitest now. The tests written first and failing:
  - `cms.test.ts` (no `getSite`)
  - `SiteNav.test.tsx` and `SiteFooter.test.tsx` (missing modules)
  - the library's `settings.test.ts` (no `gerardyabutSettings`)
- **Playwright:** the app's first spec, `apps/gerardyabut/e2e/home.spec.ts`,
  was written after the code, against the imported content. It covers:
  - settings, blocks and resolved projects on `/`
  - a nav anchor
  - a 404
  - the `/home` redirect

  CI's e2e job runs the import, then the spec. The spec starts the CMS's
  `next start` and builds the portfolio against it.

- **Real check:**
  - Ran the import on the dev database. It replaced an older one-block test
    home page, using `--overwrite`. A second run kept everything.
  - Both apps ran locally. `/` showed the settings, the three projects
    and all five blocks. `/no-such-page` returned 404, and `/home`
    returned 308 to `/`.
  - The spec passed 4/4 against them.

Phase 4 (2026-12-07): the gerardyabut library.

- **Toolkit:** `packages/blocks/src/resolved.ts` adds `ResolvedImage`,
  `ResolvedDocument` and `ResolvedProps<B, T>`. These are a block's
  props with references resolved: an upload is `ResolvedImage | null`,
  and a relationship is `T[collection]` (or `ResolvedDocument`), with
  null or dropped when missing. `defineLibrary<C, T>` and
  `BlockComponents<C, T>` type components against them. That settles
  phase 3's note.
- **`packages/blocks-gerardyabut`:**
  - It has five blocks: Portfolio Hero, Projects, Services, About and
    Contact, keyed `gerardyabut-*`.
  - Its components are props-only versions of the app's sections.
    Links pass `isSafeLinkUrl` and images `isAllowedImageUrl` again when
    rendering, as in the core blocks.
  - `Project`/`GerardyabutTargets` type the resolved projects.
  - `theme.css` holds the app's "Charcoal & Ember" tokens and utilities,
    for phase 5.
  - Every section except the hero has an optional `anchor`, so nav
    links like `#work` keep working.
- **CMS:** `configs.ts` merges both libraries. `registry.tsx` spreads
  both and `satisfies Record<BlockKey, BlockComponent<never>>`, since
  each `defineLibrary` already checks its own props. `gerardyabut`
  allows `[...coreKeys, ...gerardyabutKeys]`; `e2e-site` now lists
  `coreKeys` only.
- **Decided (open question):** the Projects block shows the projects
  picked, in that order, and nothing when none are picked. The first
  picked project marked `featured` is shown large. "All projects when
  none are picked" would need block-specific loading in the resolver.
  Picking keeps the block a plain function of its data, and phase 5's
  import picks all of them.

Tests written first and failing:

- `packages/blocks/src/resolved.test.ts` (type tests: missing module,
  `defineLibrary` taking one type argument).
- The library's `configs.test.ts` and one component test per block
  (12 tests: missing modules).
- `e2e/sites.spec.ts` "a page mixes a core block and a gerardyabut
  block". Against the phase 3 build it had no "Add Portfolio Services".
  "a site offers only the libraries it lists" passed there too, since no
  portfolio blocks existed; it guards the new code.
- The CMS's registry type tests (`configs.test.ts`, `infer.test.ts`,
  `registry.test.ts`) now list or derive the seven keys.

Real check on the dev database, with a scratch script, since deleted:

- A temporary published project (image `/next.svg`, featured, a tag
  and a code link) and a page whose Portfolio Projects block picked it.
- The page API answered `gerardyabut-projects` with the project resolved
  (`title`, `featured: true`, `image.url "/next.svg"`, `alt`).
- The CMS preview rendered "Featured", the title, `id="work"`, the image
  and "View code".
- The rows were deleted and `check:content` passed.

Results: toolkit 50, core 7, gerardyabut 12, CMS 211; chromium e2e 47
passed.

Phase 3 (2026-12-07): projects and resolved page blocks.

- **Projects:** `src/collections/projects.ts` has the §4 fields, with
  "Code link"/"Live link" labels on `repoUrl`/`demoUrl`. It is registered
  and on `gerardyabut`. Its `projects:*` permissions (Admin all three,
  Editor create and edit) arrive by the `projects_permissions` migration
  and the seed.
- **Resolving:** `src/fields/replace.ts` (`replaceReferences`) is the pure
  walk that swaps ids for what they point at, through arrays and blocks
  items. A missing single target becomes null and a missing list item is
  dropped; `relationships: false` resolves images only.
  `src/sites/resolve.ts` (`resolvePageBlocks`) loads the targets: one
  query per referenced collection (published, same site, readable) and
  one `loadImages` (now exported from `collections/find.ts`) for block
  and document images.
- **Where it runs:** `pageResponse` and the CMS's preview
  (`/sites/<site>/<slug>`) both resolve, so a block gets the same data in
  both places. `pageResponse` takes an injectable `blocks` registry for
  tests.
- **Writes:** these needed nothing new. The page editor's block save
  already runs `assertReferencesExist` with the block's fields, which
  `references.int.test.ts` covers (missing, wrong collection, other site).

Tests written first and failing:

- `src/fields/replace.test.ts` (5): missing module.
- `src/sites/resolve.int.test.ts` (3): ids came back unresolved. It
  covers a published project with its image, a draft and another site's
  project dropped, a single cross-site project null, and an image.

Real check on the dev database:

- `GET /api/v1/sites/gerardyabut/projects` answered an empty list.
- The existing `home` page still answered 200 through the resolver.
- `check:content` passed.

Results: unit 211, integration 98, e2e 45 passed. Visual baselines
change: `gerardyabut`'s sidebar lists Projects, and Roles lists the new
permissions.

**For phase 4:** a block's props type a relationship as an id and an
upload as a string, but resolved data holds objects. The library's
components need props typed from the resolved shape: a
`ResolvedProps<B>` mapping relationship → document JSON and upload →
image or null.

Phase 2 (2026-12-07): site settings.

- **Data:** `Site.settings` (JSONB) and the `sites:settings` permission
  ("Edit site details", admin and editor) arrive in one migration,
  `20261206164117_site_settings`; the seed has the permission too.
  `SiteConfig` gains `settings?: readonly Field[]`. `gerardyabut` declares
  name, role, location, contact email, nav links and social links;
  `e2e-site` declares name and email.
- **Code:** `src/sites/settings.ts` has `validateSiteSettings` (the
  collection validator, `fieldsToZod`), `readSiteSettings` (never writes)
  and `saveSiteSettings` (upserts the row).
- **Admin:** `/admin/sites/<site>/settings` shows the domain form to
  `sites:manage` and a "Site details" form built with `FieldInput` to
  `sites:settings`, when the site declares settings. Its action
  (`updateSiteSettings`) checks the permission before anything else. The
  sidebar's Settings link follows the same rule, so editors now see it.
- **API:** `GET /api/v1/sites/<site>` (`siteResponse` in `src/sites/api.ts`)
  answers `{ slug, name, domain, settings }`, with `settings: null` before
  anything is saved.
- **Content check:** `checkStoredContent` reports a site whose stored
  settings fail its config (`kind: "site"`, `Settings: <path>: ...`).

Tests written first and failing:

- `src/sites/settings.test.ts` and `settings.int.test.ts`: missing module.
- `api.int.test.ts` "site" and the content-check settings test: missing
  column.

The e2e tests changed in `e2e/sites.spec.ts` ("an editor edits the site
details, not the domain", "a viewer can't open the site settings") were
written before the code but not run against the old build.

Real check on the dev database: `GET /api/v1/sites/gerardyabut` answered
`{"slug":"gerardyabut","name":"Gerard Yabut","domain":null,"settings":null}`,
an unknown site `SITE_NOT_FOUND`, and `check:content` passed.

Results: unit 206 (3 new), integration 95 (8 new), e2e 45 passed. The admin's visual
baselines change, since editors now see Settings.

Phase 1 (2026-12-07): the blocks moved into workspace packages
(`workspaces: ["apps/*", "packages/*"]`).

- **`packages/blocks` (`@custom-cms/blocks`)** holds:
  - the field types (`src/fields.ts`, from `apps/cms/src/fields/types.ts`)
  - `DataOf` (`src/infer.ts`). It now takes the block registry as a
    parameter, so the package needs no registry; the CMS's
    `fields/infer.ts` passes its own.
  - the URL rules (`src/url-safety.ts`), which block components use
  - `defineBlock`, `defineLibrary`, `keysOf`, and `mergeConfigs`, which
    throws on a key in two libraries
  - at `@custom-cms/blocks/renderer`, a `BlockRenderer` that takes the
    registry as a prop
- **`packages/blocks-core`** holds Hero and Card Grid. Their configs and
  `coreKeys` are at the package root, with no React, for server code.
  The `core` library is at `/components`.
- **The CMS** keeps its old import paths as re-exports, so nothing else
  changed. `configs.ts` is `mergeConfigs(coreConfigs)`, and
  `registry.tsx` spreads `core.components`.

Deviations:

- Block components are typed as functions (`BlockComponent<P>`), not
  `ComponentType`. A class component's `defaultProps` stops a mixed
  registry from typing without `any`.
- The admin-only `RelationshipOption`/`MediaOption` stayed in the CMS,
  because they need Prisma's `ContentStatus`.
- There is no `transpilePackages`: this Next.js version compiles
  workspace packages itself.
- The CMS's `globals.css` has `@source "../../../../packages"`, so
  Tailwind scans the libraries. The built CSS has CardGrid-only classes
  such as `lg:grid-cols-3`.

Tests written first, which failed on the missing modules:
`packages/blocks/src/define.test.ts` (library keys, merge, duplicate
key) and `BlockRenderer.test.tsx` (passed registry, unknown key).

Results: the CMS has 203 unit tests, the toolkit 47 and core 7. That is
the previous 252 plus the 5 new ones. Integration: 87 passed. Chromium
e2e: 44 passed, 1 skipped.

This is the "CMS wiring" follow-up that
[PORTFOLIO_THEME_PLAN.md](PORTFOLIO_THEME_PLAN.md) leaves out of scope,
and the "portfolio's own content types" that
[MULTI_SITE_PLAN.md](MULTI_SITE_PLAN.md) defers to their own plan.

## The core constraint

Two apps need the same block code. The CMS needs each block's **config**
(to validate writes and build the admin form) and its **component** (for
the CMS's own preview at `/sites/<site>/<slug>`). The frontend needs the
**component** (to render the real site) and the **props type** (which is
inferred from the config). Today blocks live inside `apps/cms`, which the
frontend can't import. Copying components into the frontend would mean
two copies that drift. So block libraries become workspace packages that
both apps import.

MONOREPO_PLAN.md said a shared package is only worth building once two
apps duplicate code. Rendering blocks in the frontend is that point.

## Decisions

Agreed with the user on 2026-12-07:

- **Projects are a collection** (`projects`, on the `gerardyabut` site),
  edited like Posts and served by the API. The Projects block picks
  which ones to show, in order.
- **Nav and footer details are site-wide settings**: your name, role,
  location, email, nav links and social links. They are edited once per
  site and not repeated on every page.

My recommendations, open to change in review:

- **One package per library, plus a shared toolkit.** These are
  `packages/blocks` (the toolkit: field types, `defineBlock`,
  `defineLibrary`, `BlockRenderer`), `packages/blocks-core` (Hero, Card
  Grid) and `packages/blocks-gerardyabut` (the portfolio blocks).
  "Separate" then means separate: a library has its own folder,
  `package.json` and tests, and a site opts into it.
- **Library keys are prefixed** (`gerardyabut-hero`), except the core
  library's existing keys (`hero`, `card-grid`). Those keep their names,
  so stored blocks need no data migration. A test fails on a key used by
  two libraries.
- **Mixing happens in the site config**, as it does today: `blocks`
  lists the keys a site allows, now built from libraries:
  `blocks: [...core.keys, ...gerardyabutBlocks.keys]`.
- **The CMS preview stays plain.** The portfolio blocks use the
  portfolio's theme (ember colours, fonts). Loading that CSS into the
  CMS would restyle the admin, so the CMS's preview shows the right
  content with plain styling, and the frontend is where the site looks
  right. This is already the stance in MULTI_SITE_PLAN §5 ("a raw
  preview").

## How this relates to what already exists

- **Moves:**
  - `apps/cms/src/fields/types.ts` and `infer.ts` (the field types and
    `DataOf`) and `components/blocks/define.ts` move into
    `packages/blocks`.
  - `Hero`, `CardGrid` and their configs and tests move into
    `packages/blocks-core`.
  - The old CMS paths re-export from the packages, so `@/fields/types`
    and `@/components/blocks/configs` keep working for the rest of the
    CMS.
- **Unchanged:**
  - `fields/validation.ts`, `fields/references.ts`, the admin form
    builder, `block-validation.ts` and `content-check.ts`. They already
    work from configs; they read the merged `blockConfigs`.
  - The collection system: `projects` is an ordinary collection.
- **Extended:**
  - `SiteConfig` gains `settings` (a field list), and the `Site` table
    gains a `settings` JSON column.
  - The public page API resolves references inside block data (§5).
  - The site Settings page in the admin gets a second form.
- **Replaced:** in `apps/gerardyabut`, `src/lib/portfolio-data.ts` and
  the section components in `src/components/portfolio/` are replaced.
  The sections move into the library. `SiteNav` and `SiteFooter` stay
  in the app, reading settings.

## 1. Packages

```
packages/
  blocks/                 @custom-cms/blocks
    src/fields.ts         Field types + DataOf (moved from apps/cms)
    src/define.ts         defineBlock, BlockProps, defineLibrary
    src/BlockRenderer.tsx renders stored blocks with a given registry
  blocks-core/            @custom-cms/blocks-core
    src/hero.config.ts, Hero.tsx, card-grid.config.ts, CardGrid.tsx
    src/index.ts          export const core = defineLibrary({...})
  blocks-gerardyabut/     @custom-cms/blocks-gerardyabut
    src/*.config.ts, *.tsx (§3)
    src/theme.css         the portfolio's tokens, imported by the frontend
    src/index.ts          export const gerardyabutBlocks = defineLibrary({...})
```

```ts
// packages/blocks/src/define.ts
export type BlockLibrary<C extends Record<string, BlockConfig>> = {
  name: string;
  configs: C;
  components: { [K in keyof C]: ComponentType<BlockProps<C[K]>> };
  keys: (keyof C & string)[];
};
export function defineLibrary<const C extends Record<string, BlockConfig>>(
  library: Omit<BlockLibrary<C>, "keys">,
): BlockLibrary<C>;
```

`defineLibrary` keeps the existing compile-time check: a block without
a component, or a component whose props don't match the block's fields,
doesn't compile. The CMS's `configs.ts` merges the libraries:

```ts
// apps/cms/src/components/blocks/configs.ts
import { core } from "@custom-cms/blocks-core";
import { gerardyabutBlocks } from "@custom-cms/blocks-gerardyabut";

export const blockLibraries = [core, gerardyabutBlocks] as const;
export const blockConfigs = { ...core.configs, ...gerardyabutBlocks.configs };
```

`BlockRenderer` takes the registry as a prop. The CMS and the frontend
each pass the libraries they use.

Plumbing, checked against this Next.js version's docs before phase 1:

- `workspaces: ["apps/*", "packages/*"]`.
- Packages ship TypeScript source (no build step), listed in each app's
  `transpilePackages`.
- Tailwind v4 needs `@source "../../../packages/blocks-*/src"` in each
  app's CSS, so classes used only inside a package are generated.
- Vitest runs each package's tests (a `test` script per package, so
  Turborepo picks it up).

## 2. Site settings

```ts
// apps/cms/src/sites/gerardyabut.site.ts
export const gerardyabut = defineSite({
  slug: "gerardyabut",
  name: "Gerard Yabut",
  collections: ["posts", "categories", "projects"],
  blocks: [...core.keys, ...gerardyabutBlocks.keys],
  settings: [
    { name: "name", type: "text", required: true },
    { name: "role", type: "text" },
    { name: "location", type: "text" },
    { name: "email", type: "text" },
    {
      name: "navLinks",
      type: "array",
      fields: [
        { name: "label", type: "text", required: true },
        { name: "href", type: "text", format: "link-url", required: true },
      ],
    },
    {
      name: "socials",
      type: "array",
      fields: [
        { name: "label", type: "text", required: true },
        { name: "href", type: "text", format: "link-url", required: true },
      ],
    },
  ],
});
```

- `Site.settings Json?` holds the values. They are validated against the
  site's `settings` fields on write, using the same validator as
  collections.
- **Admin:** `/admin/sites/<site>/settings` gets a "Site details" form
  built from the fields, below the domain form. It is gated by a new
  `sites:settings` permission (migration + seed), held by admin and
  editor, so editors can change their own contact details without
  getting `sites:manage` (domains).
- **API:** `GET /api/v1/sites/<site>` returns
  `{ data: { slug, name, domain, settings } }`. It is public, like every
  read. Settings hold nothing private by definition, and the field
  descriptions say so.
- `check:content` validates each site's stored settings against its
  config.

## 3. The gerardyabut library

| Block key              | From component                | Fields                                                                                           |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `gerardyabut-hero`     | `Hero`                        | eyebrow, heading (required), primary/secondary button label + link, `stats` array {value, label} |
| `gerardyabut-projects` | `ProjectGrid` + `ProjectCard` | eyebrow, heading, description, link label + link, `projects` (relationship, many, to `projects`) |
| `gerardyabut-services` | `Services`                    | eyebrow, heading, `services` array {title, description}                                          |
| `gerardyabut-about`    | `About`                       | heading, body (textarea), image (upload)                                                         |
| `gerardyabut-contact`  | `ContactCTA`                  | heading, body, button label + link (`mailto:` allowed by `link-url`)                             |

- Components become props-only: no imports of `portfolio-data`. A
  section's anchor (`id="work"`) becomes an optional `anchor` field, so
  nav links like `#work` keep working.
- `SectionHeading` becomes an internal helper of the library, not a block.
- All links use `format: "link-url"`, and images are `upload` fields.
  This follows SECURITY_REVIEW #8/#9; no raw image URLs.

## 4. Projects collection

```ts
export const projects = defineCollection({
  slug: "projects",
  label: "Project",
  labelPlural: "Projects",
  slugField: "slug",
  titleField: "title",
  access: {
    read: "public",
    create: ["projects:create"],
    update: ["projects:edit"],
    delete: ["projects:delete"],
  },
  fields: [
    { name: "title", type: "text", required: true },
    { name: "slug", type: "text", required: true, unique: true },
    { name: "category", type: "text" },
    { name: "year", type: "text" },
    { name: "description", type: "textarea", required: true },
    { name: "image", type: "upload" },
    {
      name: "tags",
      type: "array",
      fields: [{ name: "label", type: "text", required: true }],
    },
    { name: "repoUrl", type: "text", format: "link-url" },
    { name: "demoUrl", type: "text", format: "link-url" },
    { name: "featured", type: "boolean" },
  ],
});
```

The `projects:*` permissions arrive by migration (the
`INSERT ... ON CONFLICT DO NOTHING` pattern), granted to admin and
editor, plus the seed. The collection is only on `gerardyabut`.

## 5. References inside page blocks, in the public API

`GET /api/v1/sites/<site>/pages/<slug>` resolves references inside each
block's data, so the frontend renders a page from one request:

- An `upload` becomes `{ id, url, alt, filename, mimeType, size }`, or
  `null`. This is the same shape as collection `?populate=`.
- A `relationship` becomes the target document's `{ id, slug, data }`,
  with that document's own `upload` fields resolved too. It is dropped
  (or `null` for a single value) when the target isn't published, isn't
  on this site, or is in a collection the caller can't read, the same
  rules as `?populate=`.
- Depth is fixed at block → document → media. A relationship inside a
  resolved document stays an id. There is no query parameter: page
  blocks are always resolved, since a page exists to be rendered.

The writes side already exists: `fields/references.ts` walks block data,
so a page block naming a missing or cross-site project is refused on
save. Phase 3 confirms this for `Block` rows (the page editor), not only
`blocks` fields inside documents.

## 6. The frontend

- `src/lib/cms.ts` gains `getSite()` (settings) and keeps `getPage(slug)`.
- `app/layout.tsx` renders `SiteNav`/`SiteFooter` from settings, and the
  `<title>` comes from `settings.name`.
- `app/page.tsx` renders the `home` page, and `app/[slug]/page.tsx` any
  other published page. Both use
  `<BlockRenderer blocks={page.blocks} registry={{ ...core.components, ...gerardyabutBlocks.components }} />`.
  An unknown block key renders nothing, as in the CMS today.
- A page that doesn't exist is a 404. A CMS that is down is an error
  page; there is no stale placeholder fallback.
- `globals.css` imports `@custom-cms/blocks-gerardyabut/theme.css`.
- `prisma/import-portfolio.ts` in the CMS is an idempotent script
  (upserts, run with `npx tsx`). It writes today's placeholder content
  into a database: settings, the five projects, and a `home` page with
  the five blocks, with images left empty (Unsplash URLs aren't allowed
  in `upload` fields). It is run on dev, then once on production so the
  deployed site isn't empty. After that, `portfolio-data.ts` is deleted.

## 7. Phased build order

Each phase is one PR, test-first, and leaves `main` working.

1. **Packages and the core library.** §1: move the field types and the
   two existing blocks into `packages/blocks` and `packages/blocks-core`,
   with `defineLibrary` and a registry-taking `BlockRenderer`. No
   behaviour change: every existing test passes unmodified except for
   import paths. Tests first: `defineLibrary` (keys, duplicate key across
   libraries fails), `BlockRenderer` with a passed registry.
2. **Site settings.** §2: column + migration, `settings` in
   `SiteConfig`, validation, the admin form with `sites:settings`, the
   `GET /api/v1/sites/<site>` route, `check:content`. Tests first:
   int (settings write validation, API response), e2e (an editor saves
   details, a viewer can't).
3. **Projects and resolved page blocks.** §4 and §5. Tests first:
   int (a page block's relationship resolves, drops a draft or
   cross-site project, resolves the project's image; a save naming a
   missing project is refused).
4. **The gerardyabut library.** §3: five blocks, registered in the CMS,
   allowed on `gerardyabut` alongside core blocks. Tests first:
   component tests per block (renders its props; links/images absent
   when empty), and e2e: build a page mixing `hero` (core) and
   `gerardyabut-services` in the admin, publish it, see both in the API.
5. **Frontend wiring.** §6: the app renders from the CMS, import
   script, `portfolio-data.ts` removed. Verified by running both apps
   locally against the imported dev content, and a Playwright check
   against the frontend (new: the first e2e test for that app), then the
   import run on production.

## Open questions

- ~~**Projects block with nothing picked**~~: decided in phase 4. It
  shows the projects picked, in that order, so no `sortOrder` is needed.
- **Should the frontend revalidate on publish** (a webhook to the
  frontend's revalidate route) instead of the current 60-second
  `revalidate`? Out of scope here; worth its own small change once the
  site is live. Still open after phase 5.
- **Versioning the packages:** none. They are private workspace
  packages, always built together with the apps, never published to
  npm.
