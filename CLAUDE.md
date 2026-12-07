@apps/cms/AGENTS.md

# Custom CMS — Project Conventions

Read this before writing code in this repo. Full context lives in
`docs/` — [PROJECT_PLAN.md](docs/PROJECT_PLAN.md) is the source of
truth for status/roadmap; this file is about _how_ to write code here
consistently, not _what_ to build next.

## Stack

Next.js (App Router, TypeScript, Tailwind) + Prisma 7 (driver adapter,
not the old `url` field) + PostgreSQL + NextAuth v5. See
`docs/INSTALLATION.md` if reproducing this setup elsewhere — it has
exact commands and the gotchas hit getting each piece working.

## Monorepo layout

This is a monorepo (see `docs/MONOREPO_PLAN.md`). `apps/cms/` is the
CMS itself — everything below in this file (`src/`, `prisma/`, etc.) is
relative to `apps/cms/`, not the repo root, unless stated otherwise.
`docs/`, `.github/workflows/`, `.claude/skills/`, and this file stay at
the repo root as monorepo-wide concerns. Root `package.json` only holds
workspace/Turborepo config — app dependencies and scripts live in each
app's own `package.json`. Root-level `npm run dev`/`build`/`lint`/
`typecheck`/`test` fan out to every app and package via Turborepo
(`turbo.json`); run inside `apps/cms/` directly to work on just that
app. `packages/` holds the block library packages both apps import
(`docs/BLOCK_LIBRARIES_PLAN.md`), each with its own tests.

## File layout conventions (within `apps/cms/`)

- `src/app/` — routes (App Router). `page.tsx` for pages, `route.ts`
  for API handlers, `proxy.ts` at `src/` root for route-gating
  (**not** `middleware.ts` — that's the deprecated Next.js 16 name and
  runs in the Edge runtime, which breaks Prisma's `pg` driver).
- `src/lib/` — shared server-side utilities: `prisma.ts` (DB client),
  `auth.ts` (NextAuth config), `rbac.ts` (authorization), `api-response.ts`
  (REST response envelope).
- `src/components/blocks/` — where the CMS merges its block libraries:
  `configs.ts` (key → config, via `mergeConfigs`), `registry.tsx`
  (key → component) and `BlockRenderer.tsx`. The blocks themselves live
  in block library packages at the repo root
  (`docs/BLOCK_LIBRARIES_PLAN.md`): `packages/blocks` is the toolkit
  (field types, `defineBlock`, `defineLibrary`, the renderer) and
  `packages/blocks-core` holds Hero and CardGrid;
  `packages/blocks-gerardyabut` and `packages/blocks-terminal`
  (`docs/TERMINAL_BLOCKS_PLAN.md`) hold portfolio sections. Adding a block to a
  library means: a `<name>.config.ts` in its package (`defineBlock`, with
  the same field config as collections), an entry in the package's
  configs map (`src/index.ts`), and the component (props typed
  `BlockProps<typeof config>`) in its `defineLibrary` call
  (`src/components.ts`). A new library is also added to `configs.ts`
  and `registry.tsx` here. Keys are prefixed with the library's name
  (`gerardyabut-hero`); only the core library's predate that. No seed
  row: the `Component` row is created the first time the block is used
  (`docs/TYPED_CONFIG_PLAN.md`).
- `prisma/` — `schema.prisma`, `migrations/` (committed), `seed.ts`.
- `docs/` — all planning/reference docs. Every substantial feature gets
  a design doc here _before_ being built (see `COLLECTIONS_PLAN.md`,
  `RBAC_PLAN.md` as examples) — write the plan, get it reviewed/agreed,
  then implement. The `create-plan` skill
  (`.claude/skills/create-plan/`) encodes exactly when this applies
  (and when it doesn't — small/patterned changes skip it) and the
  doc's expected shape; it's meant to trigger proactively based on
  task size, not only when explicitly invoked.

## Code conventions

- **Server Components by default.** Only add `"use client"` when you
  actually need interactivity/hooks (see `src/components/providers.tsx`,
  `src/app/login/page.tsx` for the only two current examples).
- **Server Actions for admin mutations** (`"use server"` at the top of
  an `actions.ts` file, e.g. `src/app/admin/sites/[site]/pages/actions.ts`), not API
  routes — API routes (`src/app/api/`) are for the external-facing REST
  API only.
- **Authorization: every mutating action starts with a role check,
  before any database write.** Use `requireRole(WRITE_ROLES)` from
  `src/lib/rbac.ts` (throws if unauthorized) in Server Actions, and
  `hasRole(session?.user?.role, WRITE_ROLES)` (boolean) to conditionally
  render write-only UI. Don't rely on the UI hiding a control as the
  only protection — the server action itself must check too (this was
  a real Critical-severity bug once, see `docs/SECURITY_REVIEW.md`).
- **Prisma types, not hand-written ones.** Import types from
  `@prisma/client` (`import type { Role } from "@prisma/client"`)
  rather than redefining shapes that already exist in the schema.
- **TypeScript strict mode is on.** Don't add `any` to work around a
  type error — find the real shape. There are none in `src/` (the block
  registry's used to be the one exception; it's typed from the block
  configs since `docs/TYPED_CONFIG_PLAN.md` phase 2).

## REST API conventions (`src/app/api/v1/`)

- Versioned from day one: `/api/v1/...`.
- Every response goes through `apiSuccess`/`apiError` from
  `src/lib/api-response.ts` — never hand-roll `NextResponse.json(...)`
  in a route handler. Success: `{ data }` or `{ data, meta }`. Error:
  `{ error: { code, message } }`.
- List endpoints: offset pagination via `?page=&pageSize=`, `pageSize`
  capped server-side at 100 (`Math.min(pageSize, 100)`) — never trust a
  client-supplied limit unbounded.
- Read endpoints are public and only ever return `status: "PUBLISHED"`
  content — draft/archived content must never leak through the public
  API regardless of who's asking (no auth check needed _because_ of
  this filter, not despite it). The one exception is the draft endpoint
  `/api/v1/sites/[site]/preview/...` (`docs/SITE_PREVIEW_PLAN.md`): it
  serves drafts, so it requires the site's preview secret and answers
  401 without it. Never add a draft read anywhere else.
- Write endpoints (none exist yet) must use the same role/permission
  system as the admin UI — no separate auth path.

## Database conventions

- Schema changes: edit `prisma/schema.prisma`, then
  `npx prisma migrate dev --name <description>` locally (commit the
  generated migration). Production applies migrations automatically on
  deploy (`prisma migrate deploy` runs as part of the Vercel build
  script) — never run `migrate dev` against production.
- **`prisma generate` must be an explicit step in any build/CI script**
  that type-checks or builds this project — don't assume it happened.
  Neither `migrate deploy` nor, since Prisma 7, `migrate dev` runs it,
  and a locally-generated client sitting in `node_modules` will mask a
  missing step until a genuinely clean environment (CI, a fresh Vercel
  build) exposes it. Hit this exact bug twice — see
  `docs/PROJECT_PLAN.md` §7 "Known gotchas".
- **Changing a block or collection field.** Block and collection
  fields live only in code (`docs/TYPED_CONFIG_PLAN.md`), and stored
  data keeps its old shape. So a rename (`ctaHref` → `href`), a removed
  block, or a stricter rule needs a data migration **in the same PR**
  as the config change: a Prisma migration that rewrites `Block.data`
  (and `blocks` items inside `Document.data`, or the collection's own
  `Document.data`) and, since drafts and versions
  (`docs/ADMIN_UI_PLAN.md` §5), `Version.snapshot` too: a page snapshot
  holds `blocks` items, a document snapshot is its data. Only the
  newest draft of each page or document is checked, but an old version
  opened from the Versions tab loads into the form as stored, so
  rewrite them all. `prisma migrate deploy` applies it in the Vercel
  build, so data and code switch together; during the build the old
  code renders the new data (a missing prop renders as missing, no
  crash). If that gap matters, ship a fallback (`href ?? ctaHref`)
  first, then the rename, then drop the fallback. The safety net is
  `npm run check:content` (`src/lib/content-check.ts`): it runs in the
  build script after `migrate deploy` (so in CI's e2e job and on every
  Vercel deploy) and fails the build, listing ids, when any stored
  block, document or newest draft doesn't match its config. Run it locally against
  the dev database before opening such a PR.
- Seed script (`prisma/seed.ts`) is idempotent (`upsert`, never
  `create` alone) and reads `SEED_USER_PASSWORD` from the environment
  rather than hardcoding a real password — falls back to `changeme123`
  only for local convenience, with a console warning.

## Before committing, always run

```
npm run format:check
npm run lint
npm run typecheck
npm run test
```

(`npm run format` to actually fix formatting issues it finds.) CI runs
these same four on every push/PR — see `.github/workflows/ci.yml`.

## Test-first (Vitest)

Unit tests use Vitest, colocated with the code they test; the file
suffix picks the project (see `docs/UNIT_TESTING_PLAN.md` §2). Run
`npm run test:watch` inside `apps/cms/` while working.

- **New or changed logic in `src/lib/`, `src/fields/`, `src/collections/` and
  the block library packages (`packages/*/src/`) is
  written test-first:** write the failing test, watch it fail, then
  write the code.
- **Every bug fix starts with a failing test** that reproduces it, at
  the lowest layer that can (unit before Playwright).
- Logic whose correctness is SQL (rate limiter, RBAC lookups) is tested
  against a real database in `*.int.test.ts`, not a mocked Prisma
  client: `npm run test:int` with `DATABASE_URL` pointing at a `*_test`
  database (it refuses anything else; see `docs/INSTALLATION.md` §10).
  Create uniquely named rows and delete them afterwards (helpers in
  `src/test/`).
- UI-only and page-level changes keep relying on Playwright (`e2e/`).
- Tests import `describe`/`it`/`expect` from `vitest` (no globals).

## Verification standard

Don't trust type-checking alone for anything touching the database or
auth. Before considering a feature done: create real (temporary) test
data, hit the actual route/action against it, confirm the real
response/behavior, then clean up the temporary data _and_ delete any
one-off test scripts — never leave scratch scripts in the repo. This
project's history has repeated examples (`prisma/test-page.ts`,
`cleanup-test.ts` pattern) — always temporary, always removed after.

## Git conventions

- Small, logical commits — one concern per commit, not one giant dump.
  Conventional prefixes: `feat:`, `fix:`, `docs:`, `chore:`.
- Every design decision worth remembering later goes in `docs/`, not
  just in a commit message — commit messages explain _what changed_,
  `docs/PROJECT_PLAN.md`'s "Known gotchas" section is for _lessons that
  would otherwise get relearned the hard way_.
- **Never push directly to `main`.** As of 2026-09-15, all work lands
  through a branch + pull request, even for small or solo changes —
  `main` only ever receives merges. This is what makes CI (which runs
  on every PR, see `.github/workflows/ci.yml`) actually mean something:
  a check that runs but nothing depends on it isn't a gate.
  - Branch naming matches the commit prefixes above:
    `feat/short-description`, `fix/short-description`,
    `docs/short-description`, `chore/short-description`.
  - Workflow: create the branch, commit as normal, push the branch
    (`git push -u origin <branch>`), open a PR (`gh pr create`), let CI
    run on it, then merge. The `/create-pr` skill
    (`.claude/skills/create-pr/`) automates the branch+push+PR part of
    this.
  - Enforced by GitHub branch protection on `main` since 2026-12-04:
    changes land only through a PR, and the `checks` and `e2e` CI jobs
    must pass before it can merge, for admins too. No approval is
    required (solo repo), force-pushes and deleting `main` are
    blocked. The branch doesn't have to be up to date with `main` to
    merge, so after a conflict, rebase and wait for CI again.
