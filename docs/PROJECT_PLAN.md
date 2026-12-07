# Custom CMS — Project Plan & Status

Tracking file for this project. Update this as work progresses so it's always
clear what's done, what's in progress, and what's next.

GitHub repo: https://github.com/itsmeyuukii/custom-cms
(pushed to `main`, history split into small logical commits — run
`git log --oneline` to see them)

**Live production URL: https://custom-cms-lyart.vercel.app** (Vercel +
Prisma Postgres, both free tier)

See also: [../CLAUDE.md](../CLAUDE.md) (code conventions — read this
before writing new code, so style/patterns stay consistent),
[SEEDING.md](SEEDING.md) (how to run `prisma/seed.ts`, locally and
against a remote database, without risking your local dev pointing at
production), [MONOREPO_PLAN.md](MONOREPO_PLAN.md) (design for
restructuring into a monorepo — the CMS moves to `apps/cms/`, plus one
or more separate frontend "site" apps consuming its REST API, run
together locally via Turborepo), [COLLECTIONS_PLAN.md](COLLECTIONS_PLAN.md)
(design for the Payload-style Collections system),
[BLOCK_LIBRARIES_PLAN.md](BLOCK_LIBRARIES_PLAN.md) (block libraries as
workspace packages, the portfolio sections as CMS blocks),
[MEDIA_PLAN.md](MEDIA_PLAN.md) (design for the media upload flow,
Vercel Blob-backed),
[ADMIN_THEME_PLAN.md](ADMIN_THEME_PLAN.md) (design for a shared admin
component library/theme, styled after Catalyst without redistributing
its licensed source),
[ADMIN_UI_PLAN.md](ADMIN_UI_PLAN.md) (design for a Payload-style admin:
real field controls, one edit form per page, drafts and versions, light
and dark),
[TERMINAL_BLOCKS_PLAN.md](TERMINAL_BLOCKS_PLAN.md) (a third block
library: portfolio sections in a developer-OS look, scoped theme),
[SITE_PREVIEW_PLAN.md](SITE_PREVIEW_PLAN.md) (drafts previewed on the
real site with Next.js Draft Mode),
[BLOG_PLAN.md](BLOG_PLAN.md) (the portfolio's blog: /blog, a page per
post, Markdown, RSS, draft preview and redirects for posts),
[SEO_PLAN.md](SEO_PLAN.md) (SEO fields on pages and posts, site
defaults, sitemap, robots, search-result preview, redirects),
[E2E_TESTING_PLAN.md](E2E_TESTING_PLAN.md) (design for Playwright
e2e + visual regression testing),
[PORTFOLIO_THEME_PLAN.md](PORTFOLIO_THEME_PLAN.md) (design for breaking
the "Charcoal & Ember" portfolio theme into components for
`apps/gerardyabut`; its CMS wiring was done by BLOCK_LIBRARIES_PLAN.md),
[SECURITY_REVIEW.md](SECURITY_REVIEW.md) (vulnerability findings),
[RBAC_PLAN.md](RBAC_PLAN.md) (design for database-driven,
admin-configurable roles/departments — replaces the fixed
ADMIN/EDITOR/VIEWER enum with roles an admin creates and assigns
permissions to),
[RATE_LIMIT_PLAN.md](RATE_LIMIT_PLAN.md) (design for Postgres-backed
rate limiting on login and the public API),
[UNIT_TESTING_PLAN.md](UNIT_TESTING_PLAN.md) (design for Vitest unit,
component and test-database integration tests, and the test-first rule),
[BLOCK_VALIDATION_PLAN.md](BLOCK_VALIDATION_PLAN.md) (design for
validating block data against its component's JSON Schema, for
SECURITY_REVIEW #3),
[FORM_ERRORS_PLAN.md](FORM_ERRORS_PLAN.md) (design for showing admin
form errors to editors instead of a generic error screen),
[URL_SAFETY_PLAN.md](URL_SAFETY_PLAN.md) (design for checking block
image and link URLs, for SECURITY_REVIEW #8 and #9),
[TYPED_CONFIG_PLAN.md](TYPED_CONFIG_PLAN.md) (design for inferring
collection data and block prop types from their configs, with blocks
moving to the Collections field config, defined only in code),
[RELATIONSHIPS_PLAN.md](RELATIONSHIPS_PLAN.md) (design for checked
relationship fields: existence on write, delete protection, an admin
picker, and API filtering and populate),
[UPLOAD_REFERENCES_PLAN.md](UPLOAD_REFERENCES_PLAN.md) (design for
upload fields as checked Media references: existence, delete
protection, a thumbnail picker and API populate),
[MULTI_SITE_PLAN.md](MULTI_SITE_PLAN.md) (design for one CMS holding
several frontend sites' content: a `Site` per app, defined in code,
site-scoped admin and public API, one Vercel project and domain per app)

---

## 1. Decisions made

| Decision      | Choice                                                          | Why                                                                                                                                                  |
| ------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework     | Next.js (TypeScript, App Router, Tailwind)                      | One full-stack app — frontend + backend in one codebase                                                                                              |
| Database      | PostgreSQL                                                      | Relational, good fit for structured content (pages, posts, users)                                                                                    |
| ORM           | Prisma                                                          | Type-safe database access, generates a client from `prisma/schema.prisma`                                                                            |
| Auth          | NextAuth v5 (Credentials provider: email + password)            | Login + roles (Admin / Editor / Viewer)                                                                                                              |
| Content model | Pages & Posts, made of reusable "Components" placed as "Blocks" | So a Page is built by picking components (Hero, Card Grid, etc.) and filling in their content — this is the "components to use in pages" requirement |

## 2. Packages installed (and what each is for)

| Package                        | Role                                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `next`, `react`, `react-dom`   | The web framework itself                                                                                                             |
| `tailwindcss`                  | Styling                                                                                                                              |
| `typescript`, `@types/*`       | Type checking                                                                                                                        |
| `eslint`, `eslint-config-next` | Code linting                                                                                                                         |
| `prisma`, `@prisma/client`     | Database ORM — defines the data model and talks to Postgres                                                                          |
| `@prisma/adapter-pg`, `pg`     | Prisma 7 requires a "driver adapter" to actually connect to Postgres (this is new in Prisma 7 vs older tutorials you may see online) |
| `dotenv`                       | Loads `.env` values for Prisma's config file                                                                                         |
| `next-auth` (v5 beta)          | Login/session handling                                                                                                               |
| `@auth/prisma-adapter`         | Lets NextAuth store users/sessions in the Postgres database via Prisma                                                               |
| `bcryptjs`                     | Hashes passwords before storing them                                                                                                 |
| `tsx`                          | Lets us run TypeScript seed scripts directly (`npm run db:seed`)                                                                     |

No image upload or email-sending packages yet — those come later
depending on priorities. Hosting/deployment isn't a package but is done
(see below): Vercel, with Prisma Postgres as the production database.

## 3. What's built so far

**Tested end-to-end and working.** A local Postgres database is connected,
migrated, and seeded. Verified by hand: logged in as the seeded admin,
created a page with a Hero block via Prisma, and confirmed it rendered
correctly at its public URL with real data from the database.

- `prisma/schema.prisma` — the data model:
  - `User`, with roles/permissions via RBAC v2's `Role`/`Permission`/
    `UserRole`/`RolePermission` (see [RBAC_PLAN.md](RBAC_PLAN.md)) — the
    old fixed `role` enum field was dropped once RBAC v2 fully replaced it
  - `Page`, `Post` — content, with a `status` (DRAFT / PUBLISHED / ARCHIVED)
  - `Component` — a reusable block _definition_ (e.g. "Hero", "Card Grid")
  - `Block` — one _instance_ of a Component placed on a specific Page, with its own content
  - `Media` — uploaded file records (no upload UI yet, just the table)
- `src/lib/auth.ts` — NextAuth config (email/password login, JWT sessions, `roleSlugs` attached to session)
- `src/lib/rbac.ts` — RBAC v2 (`requirePermission`/`hasPermission`, see [RBAC_PLAN.md](RBAC_PLAN.md)), enforced on every Pages write action and reflected in the admin UI (Viewer is read-only; Admin/Editor can write, per the seeded system roles' permissions)
- `src/lib/prisma.ts` — shared database client (Prisma 7 + the `@prisma/adapter-pg` driver adapter)
- `src/proxy.ts` — blocks `/admin/*` routes unless logged in (this is Next.js 16's renamed replacement for `middleware.ts` — using the old name/Edge runtime broke Prisma's `pg` driver, see commit history)
- `src/app/login` — a working login form
- `src/app/admin` — a minimal admin area:
  - `/admin` — dashboard showing who's logged in
  - `/admin/pages` — list pages, create a new one
  - `/admin/pages/[id]` — view a page, change its status, add a Block through a form generated from that block's fields (TYPED_CONFIG_PLAN phase 5; `array` fields such as Card Grid's cards are still a JSON textarea)
  - `/admin/posts` — now the generic `/admin/[collection]` Collections UI (see below); full create/edit/publish/delete
  - `/admin/media` — read-only placeholder list (no create/edit UI yet)
- `src/app/[slug]` — the **public** page: looks up a published Page by its URL slug and renders its Blocks
- `src/components/blocks/` — the actual reusable components:
  - `Hero.tsx`, `CardGrid.tsx` — two example components
  - `registry.tsx` — maps a Component's database `key` to the real React component
  - `BlockRenderer.tsx` — takes a Page's Blocks and renders each one via the registry
- `prisma/seed.ts` — creates one login per role (`admin@example.com` / `editor@example.com` / `viewer@example.com`, all sharing one password) and registers the two example Components, so there's something to click on/edit and every role is testable. Password comes from `SEED_USER_PASSWORD` in the environment (falls back to `changeme123` locally only, with a warning) — never hardcoded, so a real value is required before seeding anything shared/production.
- `.env.example` — template of the environment variables needed (`DATABASE_URL`, `AUTH_SECRET`)
- `.env` — your actual local values (gitignored, never committed). Currently points at a local Postgres database called `custom_cms` running on this machine.
- `prisma/migrations/` — the migration that created all the tables, committed to git so anyone cloning the repo can run `prisma migrate deploy`/`dev` and get the same schema
- `src/lib/api-response.ts` + `src/app/api/v1/{pages,posts}/route.ts` + `src/app/api/v1/{pages,posts}/[slug]/route.ts` — the read-only REST API (see §6). Consistent `{ data }`/`{ data, meta }`/`{ error }` envelope, offset pagination with a server-side `pageSize` cap of 100, published-only content. Verified end-to-end against real data: single-item found/not-found for both resources, empty list, populated list, and pagination actually slicing results correctly across pages.
- **Deployed to production**: https://custom-cms-lyart.vercel.app — Vercel (app hosting, auto-deploys on push to `main`) + Prisma Postgres (production database, free tier). `package.json`'s `build` script runs `prisma generate && prisma migrate deploy && next build`, so schema migrations apply automatically on every deploy. Verified working end-to-end against the live site: the production REST API (`/api/v1/pages`) returns real data from the real production database with the correct response shape.
- `CLAUDE.md` — code conventions (file layout, auth pattern, API conventions, verification standard, git conventions) read automatically at the start of work in this repo, so style stays consistent without having to re-derive it each time.
- **Media upload** — full design in [MEDIA_PLAN.md](MEDIA_PLAN.md), Phases 1–2 done 2026-09-17: `uploadMedia` Server Action (`src/app/admin/media/actions.ts`), gated on `media:upload`, validates mime type (image png/jpeg/gif/webp only) and a 4MB size cap, then uploads via Vercel Blob (`@vercel/blob`, `access: "public"`) and records the result in the `Media` table. `/admin/media` has a real upload form (file + alt text) and shows uploaded files as thumbnails with a copyable URL, since there's no visual Block editor yet to wire a picker into — the URL gets pasted into a Block's raw JSON (e.g. `CardGrid.imageUrl`) by hand. Verified end-to-end against a real Vercel Blob store: logged in as the seeded editor via a real NextAuth credentials POST, drove the actual rendered form via a real multipart POST against its real `$ACTION_ID_...` (not simulated), confirmed a real `Media` row was created with the correct `uploaderId`/`mimeType`/`size`, and confirmed the returned Blob URL was genuinely publicly fetchable (200, correct content-type) before cleaning up the test blob and row. **Phase 3 (deletion) done 2026-09-17**: `deleteMedia(mediaId)`, gated on `media:delete` (an Admin-only permission — the seeded Editor role doesn't hold it, matching `RBAC_PLAN.md`'s system-role seed), calls Vercel Blob's `del()` then removes the `Media` row; a "Delete" button per grid item, rendered only when the session holds `media:delete`. Verified end-to-end: uploaded a real test file as editor, logged in as admin and drove the real bound server action (`deleteMedia.bind(null, item.id)`, extracting the real `$ACTION_2:0`/`$ACTION_2:1` bound-arg fields from the rendered form) — confirmed the Blob URL 404'd afterward and the `Media` table was empty. Separately confirmed the permission gate is enforced server-side, not just hidden in the UI: attempting the same action as editor (who lacks `media:delete`) came back a real `500` with `requirePermission`'s `Forbidden: insufficient permissions` error, not a silently-hidden button.

## 4. What's NOT done yet

- `array` and `blocks` fields (Card Grid's cards, collection blocks)
  are still entered as JSON in a textarea, with no add/remove UI; block
  text fields get real form controls since TYPED_CONFIG_PLAN phase 5.
  Existing blocks can't be edited or reordered in the admin yet, only
  added
- Gaps in automated tests: Playwright covers auth, RBAC, Pages CRUD,
  Media permissions/validation, and visual baselines for login, the admin
  shell and the admin screens. The real Media upload/delete test only
  runs locally (needs a Vercel Blob token), and visual coverage only
  shows seed data: lists in their empty state, no populated tables or
  page detail view (see [E2E_TESTING_PLAN.md](E2E_TESTING_PLAN.md) §5).
  Below Playwright, Vitest covers collection validation/form parsing,
  block components, the login form, the rate limiter and the RBAC/access
  checks ([UNIT_TESTING_PLAN.md](UNIT_TESTING_PLAN.md)); admin server
  actions have no Vitest tests yet (its Open questions)
  `npm run format:check`, `npm run lint`, and `npm run typecheck` all pass
  clean as of this writing, and CI runs all three on every push/PR.

## 5. Roadmap & priorities

Ordered by "do this before that," not just a wishlist — each phase either
unblocks the next one or is cheap enough that there's no reason to delay
it. Revisit this ordering any time priorities actually change; it's a
default sequence, not a locked contract.

**Build next, in order:**

1. ~~Read-only REST API (Pages & Posts)~~ — done, 2026-09-15
2. ~~RBAC v2~~ — done, 2026-09-16. Full design in [RBAC_PLAN.md](RBAC_PLAN.md)
3. ~~Media upload~~ — done, 2026-09-17 (upload + deletion)
4. ~~Admin UI theme (component library)~~ — **done**, see
   [ADMIN_THEME_PLAN.md](ADMIN_THEME_PLAN.md). Every admin page (login,
   shell, Roles & Users, Media, Pages, and the generic Collections UI)
   is on the shared `src/components/ui/` kit.
5. ~~E2E & visual regression testing (Playwright)~~ — **done**, all six
   phases of [E2E_TESTING_PLAN.md](E2E_TESTING_PLAN.md) (functional
   auth/RBAC/CRUD, then visual baselines for every themed admin screen).
6. ~~Collections system~~ — done, 2026-09-28 (P2 item 4 below)
7. ~~Enforce Collections access via RBAC v2~~ — done, as part of
   Collections (P2 item 5 below)
8. ~~Rate limiting on login and the public API~~ — done, 2026-11-03. Design in
   [RATE_LIMIT_PLAN.md](RATE_LIMIT_PLAN.md) (P3 item 7 below). Phases 1-3
   (limiter, login, public API) and phase 4 (production check) done.

9. ~~Unit testing with Vitest~~ — done, 2026-11-09. Design in
   [UNIT_TESTING_PLAN.md](UNIT_TESTING_PLAN.md). Unit, component and
   test-database integration projects, plus a test-first rule for
   `src/lib/` and `src/collections/` in CLAUDE.md. Lands before #3 in
   [SECURITY_REVIEW.md](SECURITY_REVIEW.md) (block data validation) so
   that fix can be built test-first. All four phases done (#45-#48):
   40 unit/component tests in the CI `checks` job, 17 database
   integration tests in the `e2e` job.

10. ~~Block data validation~~ — done, 2026-11-09 ([SECURITY_REVIEW.md](SECURITY_REVIEW.md)
    #3) — design in [BLOCK_VALIDATION_PLAN.md](BLOCK_VALIDATION_PLAN.md).
    Ajv against each component's JSON Schema, treated as closed, with
    a 64 KB cap, for both page blocks and collection `blocks` fields.
    Built test-first on the Vitest setup from item 9 (#50-#54).
11. ~~Admin form errors~~ — done, 2026-11-11 (#55-#59). Design in
    [FORM_ERRORS_PLAN.md](FORM_ERRORS_PLAN.md). Expected errors become
    `UserError`s returned to the form via `useActionState`, so editors
    see why a save failed and keep their input; unexpected errors get a
    readable `admin/error.tsx` screen.
12. ~~Block URL safety~~ — done, 2026-12-04 (#61, #62, #64, #65). Design in
    [URL_SAFETY_PLAN.md](URL_SAFETY_PLAN.md)
    ([SECURITY_REVIEW.md](SECURITY_REVIEW.md) #8 and #9). CardGrid images
    limited to this site and Vercel Blob, Hero links can't be
    `javascript:`, checked on write (Ajv formats) and on render, and
    the CSP's `img-src` narrowed to match.
13. ~~Typed config~~ — done, 2026-12-05 (#66, #68-#72). Design in
    [TYPED_CONFIG_PLAN.md](TYPED_CONFIG_PLAN.md).
    Collection data and block props get types inferred from their
    configs (no generate step); blocks move to the Collections field
    config, defined only in code, and `Component.schema` is dropped
    over two deploys, with a stored-content check in the build.
14. ~~Relationships~~ — done, 2026-12-05 (#73-#78). Design in
    [RELATIONSHIPS_PLAN.md](RELATIONSHIPS_PLAN.md).
    Builds on item 13 (the shared field layer and the stored-content
    check). Adds a `categories` collection as the first real
    relationship (posts → category), checks targets exist on write,
    refuses deleting a document that's still referenced, replaces the
    id text box with a picker, and adds `?where[field]=` and
    `?populate=` to the public API (published targets only).
15. ~~Upload references~~ — done, 2026-12-06 (#80-#85). Design in
    [UPLOAD_REFERENCES_PLAN.md](UPLOAD_REFERENCES_PLAN.md). Depends on
    item 14: generalizes its reference machinery from collections to
    `Media` targets. Posts get an optional `cover` image, a write naming
    a missing image is refused, media in use can't be deleted (and the
    file is deleted only after the row), the id text box becomes a
    thumbnail picker, and `?populate=` includes the image's URL and alt.
16. ~~Multi-site~~ — done, 2026-12-06 (#83, #86-#90). Design in [MULTI_SITE_PLAN.md](MULTI_SITE_PLAN.md).
    Depends on item 15 (both change `src/lib/references.ts`, so phase 1
    starts once upload references lands). Gives `Page` and `Document` a
    site, moves the admin under `/admin/sites/[site]` with a site
    switcher, adds `/api/v1/sites/[site]/...`, and deploys
    `apps/gerardyabut` as its own Vercel project. Comes before the
    portfolio's own content types and new design, which get their own
    plan, scoped to `my-portfolio` from the start.
17. ~~Block libraries~~ — done, 2026-12-07 (#93-#98). Design in [BLOCK_LIBRARIES_PLAN.md](BLOCK_LIBRARIES_PLAN.md).
    Depends on item 16 (blocks are allowed per site) and is the
    CMS-wiring follow-up that [PORTFOLIO_THEME_PLAN.md](PORTFOLIO_THEME_PLAN.md)
    names (P3 item 11 below). Blocks move into
    workspace packages, one per library (`blocks-core` for Hero/Card
    Grid, `blocks-gerardyabut` for the portfolio sections), which a site
    mixes in its config. Adds site-wide settings, a `projects`
    collection, and page blocks with resolved references in the API, so
    `apps/gerardyabut` renders entirely from the CMS.
18. ~~Admin UI~~ — done, 2026-12-07 (#101-#105). Design in [ADMIN_UI_PLAN.md](ADMIN_UI_PLAN.md).
    Builds on the finished [ADMIN_THEME_PLAN.md](ADMIN_THEME_PLAN.md)
    components. Replaces the JSON textareas with real field controls,
    edits a page's blocks inline in one form, and adds drafts and
    versions (a new `Version` table; the public API is unchanged), in a
    Payload-style layout with light and dark themes.
19. ~~Terminal blocks~~ — done, 2026-12-07 (#106-#107). Design in [TERMINAL_BLOCKS_PLAN.md](TERMINAL_BLOCKS_PLAN.md).
    A third block library, `blocks-terminal`, on top of item 17's
    toolkit: boot intro, profile, biography, principles, stats,
    experience, project archive, open source, contact and a numbered
    section index, with a theme scoped to its own blocks so it mixes
    with the gerardyabut library on one page.
20. ~~Site preview~~ — done, 2026-12-07 (#109-#112). Design in [SITE_PREVIEW_PLAN.md](SITE_PREVIEW_PLAN.md).
    Depends on item 18 (drafts). The admin's Preview opens the draft on
    the real site through Next.js Draft Mode: a signed short-lived link,
    a per-site secret, and a draft endpoint that fails closed.
21. ~~SEO~~ — done, 2026-12-07 (#113-#118). Design in [SEO_PLAN.md](SEO_PLAN.md).
    One set of SEO fields on pages and posts, site-wide defaults, the
    portfolio's metadata, Open Graph cards, sitemap and robots, a
    search-result preview in the editor, and redirects on slug change.
    Blog pages on the site come right after, as their own plan.
22. ~~Blog~~ — done, 2026-12-07 (#119-#124). Design in [BLOG_PLAN.md](BLOG_PLAN.md).
    Depends on item 21. Posts on the portfolio at `/blog` and `/blog/<slug>`, their
    body as Markdown, newest first through a new `sort` list option, in
    the sitemap and an RSS feed, previewable as drafts, and redirected
    when their slug changes.

Reasoning for that order, and everything after it, follows.

### P0 — fix now, before building on top of it

~~**Close the authorization gap**~~ — **Done, 2026-09-15.** See
[SECURITY_REVIEW.md](SECURITY_REVIEW.md) findings #1/#2 and
[src/lib/rbac.ts](../src/lib/rbac.ts): `requireRole()`/`hasRole()`
with a `WRITE_ROLES = ["ADMIN", "EDITOR"]` list, enforced in every
Pages write action and reflected in the admin UI. Verified against all
three seeded roles. This is the RBAC that RBAC v2 (below) replaces —
it's correct as far as it goes, just hardcoded to three fixed roles.

### P1 — build these next, in this order

1. ~~**Read-only REST API for Pages & Posts**~~ — **Done, 2026-09-15.**
   4 routes (design below, §6), built hands-on with guidance rather than
   written wholesale — verified end-to-end against real data (single-item
   found/not-found, empty list, populated list, pagination slicing
   correctly across pages). Directly satisfies the original "public API
   for a separate frontend" goal.
2. **RBAC v2 — database-driven roles & permissions** (full plan in
   [RBAC_PLAN.md](RBAC_PLAN.md)). It's the highest-leverage remaining
   piece: it's what Media upload, Collections' access config, and any
   future API write endpoints all need, and building any of those
   against the current `WRITE_ROLES` enum first just means redoing their
   authorization wiring once this lands. Better to absorb that cost
   once, here, than three times later.

   - **Phase 1 (data model), done 2026-09-16**: `Permission`/`Role`/
     `RolePermission`/`UserRole` tables added additively — the old
     `Role` enum was renamed to `LegacyRole` (not dropped) so it could
     coexist with the new `Role` table without a name clash; existing
     `User.role` data was preserved via an `ALTER TYPE ... RENAME` in
     the migration SQL rather than the drop/recreate Prisma would have
     generated automatically, which would have nulled every user's
     role. Seeded the 12 permission keys from RBAC_PLAN.md §2 and three
     system roles (Admin/Editor/Viewer) matching today's behavior
     exactly, and backfilled a `UserRole` row for every existing user.
     Verified: seed is idempotent, `format:check`/`lint`/`typecheck`
     all pass, app boots and `/api/v1/pages` still works — no
     authorization code touched yet, so no behavior change expected.
   - **Phase 2 (`requirePermission`/`hasPermission`, call-site
     migration), done 2026-09-16**: `src/lib/rbac.ts` rewritten —
     `hasRole`/`requireRole`/`WRITE_ROLES` replaced by
     `hasPermission(roleSlugs, key)`/`requirePermission(key)`, both
     querying `RolePermission` fresh on every call (no permission
     caching, per RBAC_PLAN.md §3). `session.user.role` (enum) replaced
     with `session.user.roleSlugs: string[]`, populated in
     `src/lib/auth.ts`'s `authorize()`/`jwt`/`session` callbacks from
     each user's live `UserRole` rows at login time — role
     _assignment_ is frozen until re-login by design, but a role's
     _permissions_ are always looked up fresh, so revoking one takes
     effect immediately for everyone holding that role. All call sites
     in `actions.ts` and the admin Pages UI migrated to permission keys
     (`pages:create`, `pages:edit`). One real design gap surfaced and
     was resolved with the user: RBAC_PLAN.md's taxonomy suggested
     gating `setPageStatus` on `pages:publish`, but the seeded Editor
     role doesn't hold that permission — doing so would have silently
     regressed today's behavior (editors can currently publish).
     Resolved by gating all status transitions on `pages:edit` instead,
     preserving current behavior exactly; `pages:publish` stays defined
     but unused until there's a real distinction to enforce. Verified
     against the real app, not just types: logged in as all three
     seeded users via the actual credentials flow, confirmed
     `roleSlugs` and permission-gated UI matched expectations for each
     (dashboard, pages list, `/admin/pages/new` access), then drove the
     real `createPage` server action directly as editor (multipart
     POST with the page's actual `$ACTION_ID_...` field) — a real page
     was created and redirected to correctly — and as viewer, where
     `requirePermission` genuinely threw `Forbidden: insufficient
permissions` server-side (not just a hidden button), confirmed via
     the 500 response's error digest. Test page cleaned up after.
   - **Phase 3 (`/admin/roles` — view/edit existing roles), done
     2026-09-16**: `/admin/roles` (list: name, description, permission
     count, user count) and `/admin/roles/[id]` (edit name/description,
     checkbox grid of every `Permission` grouped by `group`) — both
     gated on `roles:manage` itself, and the sidebar's "Roles" link
     only renders for users who hold it. No role _creation_ yet, per
     the plan's phase 3 scope — proving the query shape on existing
     seeded roles first. Also resolved RBAC_PLAN.md's other flagged
     open question (lockout protection): `updateRole` now blocks a save
     that would leave nobody in the system holding `roles:manage`,
     checked before the transaction runs. Verified against the real
     app: as admin, confirmed the roles list shows the correct
     permission/user counts (12/1, 5/1, 0/1), then drove the real
     `updateRole` server action directly (multipart POST with the
     bound action's actual `$ACTION_1:0`/`$ACTION_1:1` fields) to add
     `pages:publish` to Editor — the list correctly showed 6
     permissions afterward — then reverted it back to 5. Separately
     attempted to strip `roles:manage` from Admin (the only holder) and
     confirmed the request came back `500` with the lockout guard's
     error message, and that Admin's permission count stayed at 12
     (no partial write). Also confirmed editor/viewer get redirected
     away from `/admin/roles` and don't see the nav link.
   - **Phase 4 (`/admin/users` — list users, assign/remove roles), done
     2026-09-16**: `/admin/users` (list: name, email, current roles)
     and `/admin/users/[id]` (checkbox grid of every `Role`, posting to
     `updateUserRoles`) — both gated on `users:manage`, sidebar link
     included. Also resolved the follow-on lockout question RBAC_PLAN.md
     flagged when this phase was scoped: `updateUserRoles` blocks a
     save that would leave nobody holding `users:manage` _or_ nobody
     holding `roles:manage` (not just the former — a `roles:manage`
     lockout has no recovery path through this page either). Verified
     against the real app: as admin, listed all three seeded users with
     correct roles, then drove the real `updateUserRoles` action
     directly (multipart POST with the bound action's `$ACTION_1:0`/
     `$ACTION_1:1` fields) to add Admin to editor's roles — confirmed
     in the database — then reverted it. Separately attempted to strip
     Admin's only role (the sole holder of both `users:manage` and
     `roles:manage`) and confirmed the request came back `500` with the
     lockout guard's error message and no partial write. Also confirmed
     editor gets redirected away from `/admin/users` and doesn't see
     the nav link.
   - **Phase 5 (role _creation_ from the admin UI), done 2026-09-16**:
     `/admin/roles/new` (name/slug/description form, same shape as
     `/admin/pages/new`) posts to `createRole`, which creates the role
     with zero permissions and redirects straight to `/admin/roles/[id]`
     to set them — matching how a new page starts with no blocks. No
     lockout concern here (a brand-new role holds no users yet, so it
     can't be anyone's last permission). Verified against the real app:
     as admin, drove the real `createRole` action directly (multipart
     POST with `$ACTION_ID_...`) to create a "Marketing" role — it
     showed up on the roles list and its edit page with 0 permissions
     checked — then attempted a second create with the same slug and
     confirmed it came back `500` on the `Role_slug_key` unique
     constraint (no orphan row created). Also confirmed editor gets
     redirected away from `/admin/roles/new`. Test role deleted after.
   - **Phase 6 (drop the legacy enum), done 2026-09-16 — RBAC v2
     complete**: migration `20260916054538_drop_legacy_role` drops
     `User.role` and the `LegacyRole` enum; `prisma/seed.ts` now
     assigns each seeded user's `UserRole` directly instead of
     backfilling from the enum. Before merging, confirmed via
     `git grep` that nothing outside `schema.prisma`/`seed.ts`
     referenced the legacy field or enum anymore. Verified locally:
     applied the migration, reseeded, logged in as each of
     admin/editor/viewer and confirmed `roleSlugs` in the session
     matched, confirmed editor could still create a page and viewer
     was still blocked from `/admin/pages/new`. **Production
     verification mattered here more than usual**: this repo has a
     live Vercel deployment where `prisma migrate deploy` runs
     automatically on every deploy (`package.json`'s `build` script),
     and the RBAC v2 backfill (assigning `UserRole` from each user's
     legacy enum value) only ever happened via `prisma/seed.ts` — never
     as part of a schema migration. So before merging, ran the updated
     seed script against the actual production database (via a
     temporary `DATABASE_URL` override, per `docs/SEEDING.md`) and
     confirmed it reported backfilling all 3 real production users —
     without that check, merging could have dropped the only record of
     each production user's role with nothing in `UserRole` to replace
     it, stranding everyone with zero permissions.

### P2 — depend on RBAC v2 being done

3. ~~**Media upload flow**~~ — **done, 2026-09-17** (all 3 phases: upload,
   admin UI, deletion). Full design in [MEDIA_PLAN.md](MEDIA_PLAN.md);
   see §3 above for what shipped and how it was verified.
4. ~~**Collections system**~~ — **done, 2026-09-28** (started
   2026-09-24). Full design and phase-by-phase build/verification notes
   in [COLLECTIONS_PLAN.md](COLLECTIONS_PLAN.md): the config shape
   (`src/collections/types.ts`), the `Document` Prisma model, a config →
   Zod validator generator, generic
   `createDocument`/`updateDocument`/`deleteDocument`/`setDocumentStatus`
   server actions, a generic `/admin/[collection]` admin UI, Posts
   migrated to be the first real collection (the `Post` Prisma model is
   gone), and a generic public API at `/api/v1/[collection]` /
   `/api/v1/[collection]/[slug]` that absorbed the old hand-written
   `/api/v1/posts` routes. Every phase was verified end-to-end against a
   real database, not just `tsc` — the admin UI and API phases through
   real rendered forms and real HTTP requests across editor/viewer/admin
   sessions.
5. ~~**Enforce Collections' `access` config**~~ — **done**, as part of
   item 4: `src/collections/access.ts`'s `hasCollectionAccess`/
   `requireCollectionAccess`/`hasReadAccess` are the single
   implementation the generic server actions, the admin UI, and the
   public API all check against — RBAC v2's permission keys, one system,
   not two.

### P3 — polish & operations (once the above is stable)

6. ~~CI (lint/type-check on push)~~ — **Done, 2026-09-15**, pulled
   forward out of P3 on request since it's independent of everything
   else. `.github/workflows/ci.yml` runs on every push to `main` and
   every PR: `npm install`, `prisma generate`, `next typegen`, then
   `format:check` + `lint` + `typecheck`. Hit two real issues getting it
   green — worth knowing about, see §7 gotchas below. Required since
   2026-12-04: branch protection on `main` (set through the GitHub
   API, `gh api -X PUT repos/<owner>/<repo>/branches/main/protection`)
   requires a PR and passing `checks` and `e2e` jobs, admins included.
7. ~~Rate limiting on login and on public API endpoints~~ — **done, 2026-11-03**
   ([SECURITY_REVIEW.md](SECURITY_REVIEW.md) finding #4) — design in
   [RATE_LIMIT_PLAN.md](RATE_LIMIT_PLAN.md): Postgres-backed fixed
   windows (no new service), login limited per IP + email and per IP,
   `/api/v1/*` per IP with a `429` envelope.
8. ~~Automated tests~~ — **done**, see
   [E2E_TESTING_PLAN.md](E2E_TESTING_PLAN.md)
9. ~~Deployment target~~ — **Done, 2026-09-15.** Live at
   https://custom-cms-lyart.vercel.app (Vercel + Prisma Postgres, both
   free tier, not Neon as originally planned — Vercel's own first-party
   Prisma Postgres integration turned out to be the smoother path than
   a separate Neon signup). See §7 gotchas — this took several real
   fixes to get working (env var wiring, build script, deployment
   protection). Production database is migrated _and_ seeded (admin/
   editor/viewer accounts, real password, verified via an actual login
   against the live site). Still open: Deployment Protection is still
   on for non-canonical URLs (fine, canonical production URL is
   already public — only matters if those other URLs need to be public
   too).
10. **Monorepo / multi-site restructure** — full design in
    [MONOREPO_PLAN.md](MONOREPO_PLAN.md). Not sequenced relative to the
    other P3 items above (independent concern — repo/deployment
    structure, not app features). Migration to `apps/cms/` done
    2026-09-15/16; first site (`apps/gerardyabut`, port 4002)
    scaffolded 2026-09-21, fetching real published content from the
    CMS's REST API — see MONOREPO_PLAN.md's "First site" section for
    what's done and what's still open (real design, block rendering,
    production deployment).
11. **Portfolio theme breakdown** — design in
    [PORTFOLIO_THEME_PLAN.md](PORTFOLIO_THEME_PLAN.md), the "real
    design" gap item 10 flags. Ports the "Charcoal & Ember" theme into
    `apps/gerardyabut` as placeholder-data-driven components — not
    sequenced relative to other P3 items, but a prerequisite for a
    follow-up CMS-wiring plan (replacing the placeholder data with real
    fetched content) that comes after it. That follow-up was
    [BLOCK_LIBRARIES_PLAN.md](BLOCK_LIBRARIES_PLAN.md), done 2026-12-07.

## 6. REST API design (P1 item 1 above)

Goal: let a separate frontend (or any external client) read published
content over HTTP, without touching the admin UI. Read-only to start —
write access waits for RBAC v2 (P1 item 2) and reuses its permission
model rather than the `WRITE_ROLES` enum this API doesn't otherwise need.

### Routes

**Per site, since 2026-12-06** ([MULTI_SITE_PLAN.md](MULTI_SITE_PLAN.md)
§5): every route names the site, and only ever answers with that site's
published content. The handlers are in `src/sites/api.ts`.

```
GET /api/v1/sites/<site>                       the site's name, domain and settings
GET /api/v1/sites/<site>/pages                 list a site's published pages
GET /api/v1/sites/<site>/pages/<slug>          one published page, blocks resolved (references too, below)
GET /api/v1/sites/<site>/<collection>          ?page ?pageSize ?where ?populate
GET /api/v1/sites/<site>/<collection>/<slug>   ?populate
```

A page's blocks come with their references resolved
([BLOCK_LIBRARIES_PLAN.md](BLOCK_LIBRARIES_PLAN.md) §5): a relationship
becomes the published document on the same site (with its own images),
and an upload becomes `{ id, url, alt, filename, mimeType, size }`. A
missing target is `null` or dropped from a list. An unknown site is
`404 SITE_NOT_FOUND`; a collection the site doesn't
have is `404 COLLECTION_NOT_FOUND`, the same as an unknown one. The
unscoped routes below (`/api/v1/pages/...`, `/api/v1/<collection>/...`)
were removed in MULTI_SITE_PLAN phase 5 and now 404. The CMS's own
render of a page is `/sites/<site>/<slug>`.

The original (now removed) routes, implemented as Next.js Route Handlers, versioned from day one so a future
breaking change doesn't disturb existing consumers. This was the original
shape; the Posts routes were later absorbed into the generic
`/api/v1/[collection]` routes — see "Relationship to the Collections
system" below for the current state:

```
src/app/api/v1/pages/route.ts          GET  — list published pages
src/app/api/v1/pages/[slug]/route.ts   GET  — one published page, blocks resolved
src/app/api/v1/posts/route.ts          GET  — list published posts (superseded — see below)
src/app/api/v1/posts/[slug]/route.ts   GET  — one published post (superseded — see below)
```

Both `[slug]` handlers reuse the exact same Prisma query already written
in [src/app/[slug]/page.tsx](../src/app/[slug]/page.tsx) (`status:
"PUBLISHED"` filter, `blocks` included ordered + joined to `component`) —
this is why it's low-risk, low-effort work: no new query logic, just a
JSON-serializing wrapper around queries that already exist and are
already tested.

### Response shape

One consistent envelope, not a per-endpoint bespoke shape:

```ts
// success — single item
{ "data": { ... } }

// success — list
{ "data": [ ... ], "meta": { "page": 1, "pageSize": 20, "total": 57 } }

// error
{ "error": { "code": "NOT_FOUND", "message": "..." } }
```

A small `src/lib/api-response.ts` helper (`apiSuccess(data, meta?)`,
`apiError(code, message, status)`) keeps every route consistent instead
of each one hand-rolling `NextResponse.json(...)`.

Pagination: simple `?page=1&pageSize=20` query params (offset-based) to
start — easy to reason about for a CMS-content use case, easy to `LIMIT`/
`OFFSET` in the underlying Prisma call. Cap `pageSize` server-side (e.g. 100) so a client can't request an unbounded result set.
Both are validated (`src/lib/pagination.ts`, since RELATIONSHIPS_PLAN
phase 5): anything but a whole number of 1 or more is a
`400 INVALID_PAGINATION`, and `pageSize` is capped at 100.

### Relationship query parameters

The collection endpoints take two more, for top-level `relationship`
fields only ([RELATIONSHIPS_PLAN.md](RELATIONSHIPS_PLAN.md) §5):

- `GET /api/v1/<collection>?where[<field>]=<id>` lists the published
  documents whose field holds that id. Several `where` params AND
  together; a `many` field can be given several ids (it must hold all
  of them), a single one takes one. Any other field is
  `400 INVALID_FILTER`. Example: `/api/v1/posts?where[category]=<id>`.
- `?populate=<field>[,<field>]` (list and `/<collection>/<slug>`)
  replaces the ids with the related documents, one level deep. A
  target that isn't published, doesn't exist, or is in a collection the
  caller can't read is `null` (dropped from a `many` list), so
  populate never shows what the target's own endpoint wouldn't. Any
  other field is `400 INVALID_POPULATE`.
- `?populate=` also takes top-level `upload` fields
  ([UPLOAD_REFERENCES_PLAN.md](UPLOAD_REFERENCES_PLAN.md) §5): the id
  becomes `{ id, url, alt, filename, mimeType, size }`, or `null` when
  the image no longer exists. Example: `/api/v1/posts?populate=cover`.
  Upload fields can't be used in `where`.

### Auth

- **Read endpoints stay public**, same trust boundary as the existing
  public `/[slug]` page: only ever return `status: "PUBLISHED"` content,
  never draft/archived, regardless of who's asking.
- **Write endpoints** (not built yet) go behind
  `requirePermission(...)` from RBAC v2 (see
  [RBAC_PLAN.md](RBAC_PLAN.md)) once that lands — no separate auth
  system. For a headless client that isn't a logged-in browser session
  (e.g. a build script), add a scoped `ApiKey` model (`key` hash, a set
  of permission keys, optional expiry) rather than expecting external
  clients to hold NextAuth session cookies.
- ~~Rate limit before this is public-facing beyond localhost~~ (P3, ties to
  [SECURITY_REVIEW.md](SECURITY_REVIEW.md) finding #4): done, 120 requests/min per IP, see [RATE_LIMIT_PLAN.md](RATE_LIMIT_PLAN.md) §4. An unauthenticated
  read endpoint is also the easiest thing to hammer.

### Relationship to the Collections system

This section describes the original hand-written Pages/Posts API design.
That stepping stone is now half-retired: Posts is the Collections
system's first real collection
([COLLECTIONS_PLAN.md](COLLECTIONS_PLAN.md) phases 6-7), and its
hand-written `/api/v1/posts`/`/api/v1/posts/[slug]` routes are gone,
absorbed into the generic `/api/v1/[collection]` /
`/api/v1/[collection]/[slug]` routes every collection now shares. `Page`
stays hand-written for now (it has its own Block/Component rendering
concerns a generic collection doesn't) — whether it becomes a collection
itself later is still an open question, not a decision made.

## 7. Known gotchas (so you don't get stuck on these again)

- **Prisma 7 changed how the database URL is configured.** It's no longer in `schema.prisma` — it lives in `prisma.config.ts` and the actual Postgres connection happens through a "driver adapter" (`@prisma/adapter-pg`) passed into `PrismaClient`. Any online tutorial using `datasource db { url = env(...) }` is for an older Prisma version and won't work here.
- **Next.js 16 renamed `middleware.ts` to `proxy.ts`.** We hit this directly — the old `middleware.ts` runs in the Edge runtime, which can't load Prisma's Postgres driver, and every `/admin` request 500'd until we renamed the file.
- **The local Postgres password was reset once**, on 2026-09-14, to get a working connection (nobody on this project had the original password). New password lives only in `.env` (gitignored).
- **`npm ci` can fail in CI even when `npm install` works fine on your own machine.** We hit this: `package-lock.json` had incomplete entries for `@emnapi/runtime`/`@emnapi/core` — optional WASM-fallback dependencies of `sharp` with genuinely conflicting version requirements from different packages, which npm on Windows didn't fully resolve into the lockfile even after a clean reinstall. Fix was using `npm install` in CI instead of `npm ci` — slightly less strict, but sidesteps this class of cross-platform optional-dependency issue entirely. If `npm ci` ever fails in CI with "Missing: X from lock file" while `npm install` works locally, this is why.
- **`tsc --noEmit` can pass locally but fail in CI on Next.js's generated types** (e.g. `Cannot find name 'LayoutProps'`). `tsconfig.json` includes `.next/types/**` — but there are _two separate_ generated-types locations: `.next/types/` (from `next build` or `next typegen`) and `.next/dev/types/` (from `next dev`, populated the first time you ever run the dev server on a machine). Once you've run `next dev` locally even once, `tsc` quietly succeeds using the dev-server copy, masking that `.next/types/` was never generated — which CI, having never run `next dev`, doesn't have. Fix: run `npx next typegen` (generates types without a full build) before type-checking in CI.
- **`prisma migrate deploy` does not run `prisma generate` for you** — unlike `migrate dev` before Prisma 7 (see the next item). Our build script was `prisma migrate deploy && next build`, and it worked locally (because `node_modules/@prisma/client` was already generated from earlier local work) but failed on Vercel's genuinely fresh build with `Module '@prisma/client' has no exported member 'PrismaClient'` — the exact same "local leftover artifact masks a missing build step" trap as the `next typegen` gotcha above, just for a different generated artifact. Fix: `prisma generate && prisma migrate deploy && next build`.
- **Since Prisma 7, `prisma migrate dev` doesn't run `prisma generate` either** (2026-12-04, TYPED_CONFIG_PLAN phase 2). Making `Component.schema` optional, `migrate dev` created and applied the migration, but `tsc` still said `schema` was required in `prisma.component.upsert` until `npx prisma generate` ran by hand. After any schema change, run `prisma generate` before trusting a type error that mentions a Prisma model.
- **Playwright's `getByLabel` matches the label's text, not the accessible name** (2026-12-05, TYPED_CONFIG_PLAN phase 5). A required field's label renders `Heading *`; the asterisk is `aria-hidden`, so the textbox's accessible name is `Heading`, but `getByLabel("Heading", { exact: true })` still found nothing, and without `exact` it also matched `Subheading`. Use `getByRole("textbox", { name: "Heading", exact: true })` for an exact match on a required field.
- **Prisma names migrations by UTC time, so hand-written ones must sort after it** (2026-12-05, RELATIONSHIPS_PLAN phase 3). Two hand-written migrations were named with the local date (`20261205020000_...`, `20261205090000_...`) while UTC was still 2026-12-04. The next `migrate dev` named its migration `20261204221901_...`, sorting it before migrations production had already applied, so a fresh database would apply them out of order. When writing a migration by hand, name it after the newest folder in `prisma/migrations/`, not after the clock. If a generated one sorts too early, rename the folder and update `migration_name` in `_prisma_migrations` on each local database that applied it.
- **Signing out of a JWT session doesn't end it on its own** (2026-12-06). Auth.js re-signs the session token and re-sets the cookie on every request that reads the session, and `signOut` only clears the cookie: the token stays valid for its 30 days. So a request already in flight during sign-out (a sidebar prefetch, the post-action refresh) could set the cookie again, and the user was still logged in (about 1 in 25 sign-outs under parallel load). Database sessions would fix it, but the Credentials provider only supports JWTs. Fix: each session gets a stable `sid` claim at sign-in (the token's own `jti` changes on every re-sign), the `signOut` event records it in `RevokedSession` until the token's expiry, and the `jwt` callback returns `null` for a revoked or missing `sid`, which makes Auth.js clear the cookie (`src/lib/session-revocation.ts`). `e2e/auth.spec.ts` puts the pre-logout cookie back after signing out to prove it. Tokens issued before this had no `sid`, so everyone signed in once more after it deployed.
- **Playwright's 5s `expect` timeout is too short for this suite run in parallel** (2026-12-06). Every worker drives one `next start` server: on a 22-core machine (11 workers) a sign-in took 3-4.7s (pure-JS bcrypt, then the `/admin` render) and a create-then-redirect 5-6s, so `toHaveURL` after a form submission failed at random, in specs that had nothing wrong with them. A trace showed slow server responses, not lost clicks. `playwright.config.ts` sets `expect.timeout` to 10s, and the longest flow (`categories.spec.ts`'s delete test) is `test.slow()`. When an e2e wait fails only under the full suite, measure before suspecting the app.
- **`next start` loads `.env`, real Blob token included** (2026-12-06, UPLOAD_REFERENCES_PLAN phase 2). Exporting only `DATABASE_URL`, `AUTH_SECRET` and `SEED_USER_PASSWORD` keeps the token out of the Playwright process (so the real-upload test skips), but the server Playwright starts reads `.env` itself. So anything an e2e test makes the app do against Vercel Blob goes to the real store: deleting a test Media row sent a real delete request for its URL. `deleteMedia` now only deletes URLs on Vercel Blob (`isBlobUrl`), and e2e Media rows point at a path on this site. Any new code that calls Blob should be just as careful about what reaches it from test data.
- **`prisma migrate dev` refuses to run non-interactively when a migration needs hand-written SQL** (2026-12-06, MULTI_SITE_PLAN phase 1). Adding a required column to a table with rows makes `migrate dev --create-only` warn and then exit with "the environment is non-interactive" (as in an agent's or CI shell), writing nothing. Get the DDL with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, write `prisma/migrations/<UTC timestamp>_<name>/migration.sql` by hand (nullable column, backfill, then `SET NOT NULL`), apply it with `migrate deploy`, and confirm the same `migrate diff` then prints an empty migration.
- **Moving or renaming a route breaks a local `next build` on stale `.next/dev/types`** (2026-12-06, MULTI_SITE_PLAN phase 2). `next dev` writes route validators to `.next/dev/types/`, and `tsconfig.json` includes them, so after a route folder moves, `next build`'s type check fails with "Cannot find module '.../src/app/<old route>/page.js'" until `next dev` runs again. CI never has that folder; locally, delete `.next/dev` (it's generated) and build again.
- **A `tsx` script doesn't load `.env`; Next.js does** (2026-12-07, BLOCK_LIBRARIES_PLAN phase 4). A scratch script importing `src/lib/prisma.ts` failed with "SASL: client password must be a string": `DATABASE_URL` was unset, because only `next dev`/`next start` (and `prisma.config.ts`) read `.env`. Run such scripts as `npx tsx --env-file=.env <script>.tmp.ts`.
- **`npm run check:content` against `custom_cms_test` needs `CMS_E2E_SITE=1`** (2026-12-06, MULTI_SITE_PLAN phase 4). The e2e suite writes pages and documents to `e2e-site`, a site registered only when that variable is set (Playwright sets it for its server). Without it, the check reports the `e2e-site` row as an orphaned site and fails. CI is unaffected: its build runs the check before the e2e suite, on a database that has never held `e2e-site`.
- **A Vercel storage integration's "Custom Prefix" field doesn't rename one variable — it prepends to several at once.** Connecting a database integration (e.g. Prisma Postgres) actually creates multiple env vars under the hood (a pooled URL, a direct URL, a provider-specific one — in our case suffixed `_POSTGRES_URL`, `_DATABASE_URL`, `_PRISMA_DATABASE_URL`). The "Custom Prefix" field prepends whatever you type (plus the visible trailing `_URL`) to _all_ of them, so typing "DATABASE" to try to get a clean `DATABASE_URL` instead produces `DATABASE_URL_POSTGRES_URL`, `DATABASE_URL_DATABASE_URL`, etc. — none of them literally `DATABASE_URL`. Easiest fix: leave the prefix empty when connecting (the default unprefixed name is often already what you want), or just manually create/edit a plain `DATABASE_URL` variable with the real value copied from one of the generated ones afterward.
- **Some Vercel env vars marked "Secret" genuinely cannot be viewed or copied from the dashboard once saved** — no eye icon, and even "Copy to Clipboard" can show as locked/disabled in the `...` menu depending on how the variable was created (e.g. by an integration). If you need the actual value and it's locked in Vercel, check the integration/provider's own dashboard instead (e.g. Prisma Postgres's own resource page has a "Quickstart" panel showing real connection strings in plain, copyable text) — don't assume Vercel's UI is the only source of truth for a value you set there.
- **Vercel's Deployment Protection blocks unauthenticated access to _every_ URL for a project by default, including what looks like it should be the public production site** — requests get a `302` to `vercel.com/sso-api`. This can make you think a deployment is broken when it's actually just protected. Check **Settings → Deployment Protection** and disable it for Production if the site is meant to be public. Separately: **the actual canonical production domain is whatever's listed under a deployment's "Domains" section — never guess it from the project name.** `<project-name>.vercel.app` is a _global_ namespace across all Vercel users, not scoped to your account — if that exact name is already taken by someone else, Vercel silently assigns a different one (ours ended up `custom-cms-lyart.vercel.app`, not `custom-cms.vercel.app`), and querying the guessed-wrong one will hit a completely unrelated stranger's app with no error indicating the mismatch.
- **Auth.js returns `UntrustedHost` (500 on every `/api/auth/*` request) under `next start` on localhost.** It only auto-trusts the request host on Vercel; anywhere else in production mode you need `AUTH_TRUST_HOST=true` (or `trustHost: true`). Invisible in `next dev`, which is why it only surfaced when Playwright started running against a production build. The Playwright config sets it for the test web server only; the app itself is unchanged.
- **An unset GitHub Actions secret expands to an empty string, not to "unset".** `${{ secrets.SEED_USER_PASSWORD }}` with no such secret gives `SEED_USER_PASSWORD=""`, so `process.env.X ?? "fallback"` does _not_ fall back and the seed script hashes an empty password. The e2e job now uses a fixed throwaway value in the workflow instead (its database is destroyed after every run); test code reads it with `||`.
- **Playwright's `toHaveURL` with a loose regex can pass too early.** `/\/admin\/pages\/[^/]+$/` also matches `/admin/pages/new`, the form the test was still on, so the assertion passed before the submit finished. Exclude the starting URL explicitly (`(?!new$)`).
- **A Playwright retry silently accepts a missing screenshot baseline.** With the default `updateSnapshots: "missing"`, the first attempt writes the missing PNG (and fails), then the CI retry compares against the file it just wrote and passes, so a visual spec with no committed baseline shows up as "flaky" rather than failed. `playwright.config.ts` sets `updateSnapshots: "none"` under CI. Baselines come from the CI e2e job's `visual-baselines` artifact instead (see [E2E_TESTING_PLAN.md](E2E_TESTING_PLAN.md) §4).
- **Prisma treats an `undefined` value in `where` as "no filter", not "match nothing".** `prisma.rolePermission.findFirst({ where: { permission: { key: undefined } } })` matches any permission, so `hasPermission(roles, undefined)` returns `true` for any role holding at least one. Found when an integration test built its config before `beforeAll` had created the key. Typed code can't pass `undefined` there, but a runtime value could, so `roleSlugsHavePermission` in `src/lib/rbac.ts` now returns `false` for an empty key, covered by `rbac.int.test.ts`. Any other query built from a value that might be missing needs the same guard.
- **With Vitest `globals` off, Testing Library doesn't unmount between tests.** It only auto-registers `cleanup` when it finds a global `afterEach`, so rendered components pile up in the same document and `getByRole` starts finding duplicates. `vitest.setup.components.ts` calls `cleanup()` in its own `afterEach`.
- **With `@prisma/adapter-pg`, a unique-constraint error (`P2002`) has no `meta.target`.** The usual way to tell which field collided is missing; the only trace is the constraint name under `meta.driverAdapterError.cause.constraint.index` (e.g. `Role_slug_key`). `toFormState` in `src/lib/form-errors.ts` reads the field from there.
- **React 19 resets a form after every action it runs, including a failed one,** so a `<form action>` wipes what the editor typed exactly when the server rejects it. `ActionForm` submits through `onSubmit` + `preventDefault()` + `startTransition` instead, but still sets `action`: without it React renders none of the hidden progressive-enhancement fields, which the RBAC replay test (SECURITY_REVIEW #1) relies on to call the action directly as a viewer.
- **Next renders its own `role="alert"` element (the route announcer)** on every page, so `getByRole("alert")` finds two. Scope form-error assertions: `getByRole("main").getByRole("alert")`.
- **Editing a form again right after a publish can race its refresh.** An e2e test that published, then filled the slug and published again sometimes sent the old slug: the first publish's re-render reset the field after the fill. `e2e/redirects.spec.ts` reloads the editor between the two publishes; do the same in any test that edits a form twice.
- **Next 16's `error.tsx` gets `retry`, not `reset`.** Older examples (and training data) use `reset`; the bundled docs under `node_modules/next/dist/docs/` are the source of truth here, as `apps/cms/AGENTS.md` warns.

---

_This file is meant to be kept up to date — ask to have it revised as things change._
