# Typed Config — Design Plan

Goal: a collection's document data and a block's props get their
TypeScript types from the config that defines them, with no
code-generation step. Blocks are defined with the same `fields` config
as Collections, and that config, in code, is the only copy of a
block's shape.

**Status: done (2026-12-05). All 5 phases complete.**

Phase 5 (2026-12-05): the page editor's JSON textarea is replaced by a
form generated from the block's fields. One "Add <block>" link per
entry in `blockConfigs` opens `?add=<key>`, and the page renders that
block's `FieldInput`s in an `ActionForm` (still a Server Component, no
client switcher). `addBlock` reads the key from a hidden `_component`
field, parses the form with `parseFormData(fields, formData)`, now in
`src/fields/formData.ts` and shared with collections
(`parseDocumentFormData` wraps it), then validates as before. Optional
fields left empty aren't stored. `array` fields (Card Grid's cards)
stay a JSON textarea, as in collection forms. `fieldLabel` in
`src/fields/label.ts` gives the form label and the "must be valid
JSON" message the same text. Hero's `ctaLabel` and `ctaHref` are
labelled "CTA label" and "CTA link". Tests written first: the
rewritten `e2e/pages.spec.ts` (adding a Hero through its fields, a Card
Grid with invalid cards, the `javascript:` link through the CTA field,
no "Add" links for a viewer) failed 3 of 5 on the old editor, waiting
for the "Add Hero" link; `src/fields/formData.test.ts` failed with the
module missing. Deviations:

- **How a block type is picked** wasn't in the plan: links with
  `?add=<key>` rather than a select that swaps fields client-side, so
  the page stays server-rendered and two blocks' field ids can't clash.
- **The required-field asterisk is now `aria-hidden`** in `FieldInput`
  (collection forms too). The control's `required` already tells
  assistive tech, and the label's accessible name is now the field's
  name alone. See PROJECT_PLAN §7 for the Playwright locator this
  needed.

Checked against real data: the full Playwright suite passed on a
production build against the test database (30, 1 skipped). The Hero
it stored holds exactly the filled-in fields
(`{"heading": ..., "ctaLabel": "Read more", "ctaHref": "/about"}`), and
`check:content` passes afterwards. Production applied phase 4's
`drop_component_schema` migration in the #71 deploy.

Phase 4 (2026-12-05, deploy B): migration `drop_component_schema`
drops `Component.schema`, after deploy A (#69) and the content check
(#70) were live in production (its #70 deploy passed the check, drafts
included). The seed no longer creates `Component` rows, so a fresh
database gets them the first time a block type is added. The `ajv`
package is removed (eslint's own Ajv 6 stays, as its dependency).
BLOCK_VALIDATION_PLAN and URL_SAFETY_PLAN say which of their parts this
plan replaced, and SEEDING.md and INSTALLATION.md no longer list
seeded components. CLAUDE.md's "adding a block type" steps already
said "no seed row" (phase 2). No tests were written first: the phase
only removes code and a column, and adds no behavior to test. The
existing suites are the check, plus a fresh database. Deviation: the
migration was written by hand, since `prisma migrate dev` refuses to
run a data-dropping change non-interactively; `migrate dev` afterwards
reported the schema in sync. Checked against real data: on a new
`custom_cms_phase4_test` database, `migrate deploy` and `db:seed` left
no `Component` rows and no `schema` column, the build's content check
passed, and the full Playwright suite passed (30, 1 skipped), creating
the `hero` row on first use with its name and description from code.
The database was dropped afterwards. Dev and test databases have the
migration applied.

Phase 3 (2026-12-05): `checkStoredContent()` in
`src/lib/content-check.ts` reads every `Block` and `Document` (any
status, in batches of 500) and returns the ones that fail the configs
in code, with ids: block data through `validateBlockData`, a block
whose key isn't in `blockConfigs` (`Unknown component`), a document
through its collection, or a document whose collection isn't
registered. `npm run check:content` (`prisma/check-content.ts`) prints
ids and messages, never the data, and exits 1 on any problem. Document
validation now goes through one `validateDocumentData(config, data)` in
`src/collections/validation.ts`, used by the collection actions too
(same messages). The rename playbook is in CLAUDE.md, under Database
conventions. Tests written first: `content-check.int.test.ts` (a Hero
with `ctaHref` renamed to `href`, a block whose component left the
code, an invalid and an unknown-collection document, plus valid rows
that must not be reported) failed with the module missing, and
`collections/validation.test.ts` failed (3) with the function missing.
One deviation:

- **No separate CI step.** The check is part of the `build` script
  (`prisma generate && prisma migrate deploy && npm run check:content
&& next build`), and CI's e2e job runs `npm run build` right after
  `db:seed`, so a separate step would run it twice.

Checked against real data: the dev database passes. The test database
reported its one invalid Hero (the pre-#52 leftover phase 2 found),
which was deleted as test data. With a Hero saved as
`{ heading, href }` in the test database, `npm run build` stopped at
the check naming that block, and `next build` didn't run; the page was
deleted afterwards. Production is checked by its first deploy with
this change: if a draft there doesn't match, that deploy fails with
the ids, and the current deployment stays live.

Phase 2 (2026-12-04, deploy A): `defineBlock`, `BlockConfig` and
`BlockProps` are in `src/components/blocks/define.ts`, with
`hero.config.ts`, `card-grid.config.ts` and the React-free
`configs.ts` (`blockConfigs`, `BlockKey`, `isBlockKey`). Hero and
CardGrid take their props from their configs, the registry is typed
from them (the repo's one `any` is gone), and `BlockRenderer` holds the
one read-side cast. A `blocks` field's items are now a union of the
allowed blocks with their props, closing phase 1's deviation. Block
data is validated by `fieldsToZod(config.fields, { closed: true })`
in `src/fields/validation.ts`, with the 64 KB cap. Errors are
formatted to the Ajv wording editors already knew (`(root): must have
required property 'heading'`, `foo: is not an allowed property`,
`cards: must be array`). `src/lib/block-validation.ts` keeps
`validateBlockData` and `assertValidBlock` (now `(key, data)`,
synchronous, returning the narrowed key) with no database read and no
Ajv. A collection `blocks` field checks each item in its Zod schema, so
`src/collections/blocks.ts` is gone. The page editor lists
`blockConfigs`, and `addBlock` takes a key, validates, then upserts the
`Component` row (name and description from code). Migration
`block_component_schema_optional` drops `NOT NULL` on
`Component.schema`, and the seed creates block rows from the configs
without a schema.

Tests written first: type tests for block props, the registry and the
narrowed blocks field (13 type errors before the code), the rewritten
`block-validation.test.ts` (failed: modules missing) and the collection
`blocks` tests (3 failed). Deviations from the plan:

- **The two database-backed test files were removed**
  (`block-validation.int.test.ts`, `collections/blocks.int.test.ts`).
  Their cases moved to unit tests, since validation no longer reads the
  database; integration tests are down from 30 to 19.
- **Two message changes.** A required text prop now rejects `""`
  (`heading: must NOT have fewer than 1 characters`), matching
  collections. A bad block inside a collection now carries the
  collection prefix (`Invalid data for collection "x": content.1:
Invalid data for "hero": ...`), since it's reported by the same Zod
  pass.
- **Ajv code is removed now** (it had no callers left); removing the
  `ajv` package stays in phase 4. CLAUDE.md's "adding a new block
  type" steps and its note about the registry's `any` were updated now
  rather than in phase 4, since both were wrong once this shipped.

Checked against real data: the one block in the dev database passes
the new validator. The test database has one failing block, an
invalid Hero left by an e2e run from before block validation (#52).
It's test data, and phase 3's check will report anything like it.
Production has no published pages, and drafts can't be read from
outside. On the test database, with the `card-grid` row deleted, adding
a Card Grid through the real page editor created the row (name and
description from code, `schema` null) and its block. The full
Playwright suite passed on a production build (30, 1 skipped),
including the invalid-block and `javascript:` link tests with their
unchanged messages.

Phase 1 (2026-12-04): the field types, the Zod generator and
`FieldInput` moved to `src/fields/` (`types.ts`, `validation.ts`,
`FieldInput.tsx`), with `readonly` arrays. `src/collections/types.ts`
keeps `CollectionConfig`, re-exports the field types, and adds
`defineCollection` and `CollectionData`; `collectionToZod` stays in
`src/collections/validation.ts` on top of the shared `fieldsToZod`.
`DataOf` is in `src/fields/infer.ts`. Text fields take `format`
(`link-url` / `image-url`), checked with the URL safety functions and
their messages, now exported once from `src/lib/url-safety.ts` as
`URL_FORMATS` (Ajv uses the same object until phase 4).
`fieldsToZod(fields, { closed: true })` uses `z.strictObject` at every
level, array items included. `posts` uses `defineCollection`, and
`documentData(config, document)` holds the one read-side cast:
`documentToJson` now takes the config, and the casts in `serialize.ts`
and the collection edit page are gone. Tests written first: type tests
(`src/fields/infer.test.ts`, `src/collections/types.test.ts`) failed
typecheck with the helpers missing; the `format`, `closed` and
`documentData` unit tests failed (9) before the code. One deviation,
unavoidable until phase 2: a `blocks` field's items are typed
`{ component: string; data: Record<string, unknown> }[]`, because
`BlockKey` and block props don't exist yet. Phase 2 narrows them as
§1 describes. Checked against the test database: a published post
created directly returned the same JSON from `/api/v1/posts/<slug>`
and the list endpoint (a stored `id` still can't replace the real
one), and the posts, admin forms and RBAC Playwright specs passed (10)
on a production build. CLAUDE.md's test-first rule now names
`src/fields/`.

## The problem

Three places describe the same content, and nothing keeps them in step:

- **Collection data has no type.** `posts` is declared as a plain
  `CollectionConfig`, so TypeScript forgets its field names. Readers
  cast: `document.data as Record<string, unknown>` in `serialize.ts`
  and the collection edit page, `block.data` the same way in
  `BlockRenderer`. A typo in a field name compiles.
- **Every block is written twice.** `HeroProps` in `Hero.tsx` and the
  `hero` JSON Schema in `prisma/seed.ts` are separate copies. The block
  registry types every component as `ComponentType<any>` (the one
  deliberate `any` in the repo).
- **A block's schema lives in the database.** `Component.schema` is
  seeded with `update: {}`, so a change in code never reaches an
  existing database. Adding two URL formats needed a hand-written SQL
  migration ([URL_SAFETY_PLAN.md](URL_SAFETY_PLAN.md) §2). TypeScript
  can't infer types from a database row without generating code from
  it.

Payload solves this with `payload generate:types` (and an import map
for its admin components). This plan gets the same types by inference
instead: the config objects are ordinary TypeScript, so the compiler
can read them directly. A generate step would be one more step a clean
build can miss, which is exactly the `prisma generate` failure this
project has hit twice ([PROJECT_PLAN.md](PROJECT_PLAN.md) §7). We
don't need an import map either: Payload's admin refers to components
by file path, ours imports them.

## Decisions

- **Infer types, don't generate them.** `defineCollection` and
  `defineBlock` are identity functions with a `const` type parameter,
  so TypeScript keeps the literal config (field names, `required`,
  select values) and `DataOf<...>` maps it to a data type. Nothing to
  run, nothing to commit, nothing to forget in CI.
- **Blocks use the Collections field config** (agreed over keeping
  JSON Schema plus `json-schema-to-ts`). One config language for both,
  one type helper, one Zod validator generator, and later generated
  admin forms for block data instead of the JSON textarea. `required`,
  `array` (lists) and `relationship` work in blocks exactly as in
  collections.
- **Code is the only copy of a block's fields** (agreed). The
  `Component.schema` column goes away. The `Component` table stays:
  `Block.componentId` references it, and it keeps `key`, `name` and
  `description`.
- **The column is dropped in two deploys**, so there is no window where
  running code reads a column that's gone. Deploy A (phase 2) stops
  reading it and makes it nullable. Deploy B (phase 4), a separate
  later PR, drops it.
- **A block's `Component` row is created when first used**, not by a
  deploy-time sync. Adding a block upserts the row by `key`, with
  `name`/`description` from the code config. A new block type needs no
  seed row and no deploy step.
- **Block data stays closed.** The Zod object built for a block is
  `.strict()`, so unknown props are rejected, as `closeSchema` does
  with Ajv today ([BLOCK_VALIDATION_PLAN.md](BLOCK_VALIDATION_PLAN.md)).
  The 64 KB cap stays. Error messages keep their
  `path: message` form.
- **URL formats move onto text fields:** `format: "link-url"` or
  `format: "image-url"` on a `text` field adds a Zod refinement using
  the same `isSafeLinkUrl` / `isAllowedImageUrl` from
  `src/lib/url-safety.ts`. The render guards in `Hero` and `CardGrid`
  stay.
- **Stored content is checked against the code config on every
  deploy.** Because the code config is now the only copy, a field
  rename or a stricter rule that forgot its data migration must fail
  the deploy, not quietly blank a button on live pages (§5).
- **Read-side typing is one cast, in one place.** Writes are
  validated, and the stored-content check covers old data, so reads
  don't re-parse with Zod. `documentData(config, document)` and the
  block renderer each hold the single cast for their side.

## How this relates to what already exists

- **Collections** ([COLLECTIONS_PLAN.md](COLLECTIONS_PLAN.md)): the
  field types, `collectionToZod` and `FieldInput` are reused as they
  are. They move from `src/collections/` to `src/fields/` because
  blocks now use them too. Collection behavior doesn't change.
- **Block validation** ([BLOCK_VALIDATION_PLAN.md](BLOCK_VALIDATION_PLAN.md)):
  Ajv and `closeSchema` are replaced by the Zod validator built from
  the block's fields. Same guarantees (closed objects, size cap,
  readable `UserError`s), and no database lookup, so the separate async
  pass in `src/collections/blocks.ts` folds into the collection's Zod
  schema.
- **URL safety** ([URL_SAFETY_PLAN.md](URL_SAFETY_PLAN.md), done
  #61-#65): its Ajv formats (`addFormat` in `block-validation.ts`)
  become field `format`s here; the `block_url_formats` migration that
  wrote them into `Component.schema` becomes moot once the column
  goes.
- **Form errors** ([FORM_ERRORS_PLAN.md](FORM_ERRORS_PLAN.md)):
  unchanged; validation still throws `UserError`.
- **The portfolio app** (`apps/my-portfolio/src/lib/cms.ts`) keeps its
  own `CmsBlock`/`CmsPage` types. The API response shape doesn't
  change. Sharing the inferred types is an open question.
- **Follow-up: RELATIONSHIPS_PLAN.** A `relationship` field is typed
  (`string` / `string[]`) by this plan, but its admin input stays a
  text box of ids, the target's existence isn't checked, and the
  public API has no filters. A tags-style picker, existence checks and
  API filtering get their own plan, built on this one.

## 1. Shared field layer: `src/fields/`

`src/collections/types.ts`, `validation.ts` and `FieldInput.tsx` move
here (collections re-export, so imports keep working during the
move). Arrays in configs become `readonly` so `const` inference works.
One addition, on text fields:

```ts
// src/fields/types.ts
export interface TextField extends BaseField {
  type: "text" | "textarea" | "richText";
  minLength?: number;
  maxLength?: number;
  format?: "link-url" | "image-url"; // refined with src/lib/url-safety.ts
}

export interface SelectField extends BaseField {
  type: "select";
  options: readonly { label: string; value: string }[];
  many?: boolean;
}

export interface ArrayField extends BaseField {
  type: "array";
  fields: readonly Field[];
}

export interface BlocksField extends BaseField {
  type: "blocks";
  allow?: readonly string[]; // narrowed to BlockKey by inference
}
```

The type mapping, field by field:

```ts
// src/fields/infer.ts
type Many<F, T> = F extends { many: true } ? T[] : T;
type Simplify<T> = { [K in keyof T]: T[K] }; // flattens the & for hovers

// A blocks field's items: a union over its allowed keys (all if no
// `allow`), each `{ component: key; data: that block's props }`.
type AllowedKeys<F extends BlocksField> = F["allow"] extends readonly string[]
  ? Extract<F["allow"][number], BlockKey>
  : BlockKey;
type BlockItem<K extends BlockKey> = {
  [P in K]: { component: P; data: BlockProps<(typeof blockConfigs)[P]> };
}[K];

type ValueOf<F extends Field> = F extends {
  type: "text" | "textarea" | "richText" | "date" | "upload";
}
  ? string
  : F extends { type: "number" }
    ? number
    : F extends { type: "boolean" }
      ? boolean
      : F extends SelectField
        ? Many<F, F["options"][number]["value"]>
        : F extends RelationshipField
          ? Many<F, string>
          : F extends ArrayField
            ? DataOf<F["fields"]>[]
            : F extends BlocksField
              ? BlockItem<AllowedKeys<F>>[]
              : never;

/** `required: true` fields are required keys, the rest are optional. */
export type DataOf<Fs extends readonly Field[]> = Simplify<
  {
    [
      F in Fs[number] as F extends { required: true } ? F["name"] : never
    ]: ValueOf<F>;
  } & {
    [
      F in Fs[number] as F extends { required: true } ? never : F["name"]
    ]?: ValueOf<F>;
  }
>;
```

`fieldsToZod(fields, { closed })` is today's `fieldsToZodObject` plus
the `format` refinement and a `closed` option (`.strict()` on every
object, nested `array` items included).

Tests come first: `infer.test.ts` with Vitest's `expectTypeOf`
(checked by `npm run typecheck`, which covers test files), and unit
tests for `format` and `closed` in `validation.test.ts`.

## 2. Typed collections

```ts
// src/collections/types.ts
export function defineCollection<const C extends CollectionConfig>(c: C) {
  return c;
}
export type CollectionData<C extends CollectionConfig> = DataOf<C["fields"]>;

// src/collections/posts.ts
export const posts = defineCollection({
  slug: "posts",
  fields: [
    { name: "title", type: "text", required: true },
    { name: "excerpt", type: "textarea" },
    // ...
  ],
});
// CollectionData<typeof posts>
//   = { title: string; slug: string; body: string;
//       excerpt?: string; publishedAt?: string }
```

`documentData(config, document)` in `src/collections/serialize.ts`
returns `CollectionData<C>` and replaces the `document.data` casts in
`serialize.ts` and the collection edit page. `documentToJson` builds
on it.

## 3. Blocks defined in code

Each block gets a config file with no React in it, so server-side
validation can import it without pulling in components:

```ts
// src/components/blocks/hero.config.ts
export const hero = defineBlock({
  key: "hero",
  name: "Hero",
  description: "Large banner with heading, subtext, and a call-to-action button.",
  fields: [
    { name: "heading", type: "text", required: true },
    { name: "subheading", type: "text" },
    { name: "ctaLabel", type: "text" },
    { name: "ctaHref", type: "text", format: "link-url" },
  ],
});

// src/components/blocks/configs.ts (server-safe registry)
export const blockConfigs = { hero, "card-grid": cardGrid } as const;
export type BlockKey = keyof typeof blockConfigs;
export type BlockProps<B extends BlockConfig> = DataOf<B["fields"]>;

// src/components/blocks/Hero.tsx
export function Hero(props: BlockProps<typeof hero>) { ... }

// src/components/blocks/registry.tsx: the `any` goes away
export const blockRegistry: {
  [K in BlockKey]: ComponentType<BlockProps<(typeof blockConfigs)[K]>>;
} = { hero: Hero, "card-grid": CardGrid };
```

Forgetting to register a component, or registering one whose props
don't match its config, is now a type error. `BlockRenderer` narrows
`block.component.key` with an `isBlockKey` guard and holds the one
read-side cast.

`src/lib/block-validation.ts` keeps its exports (`validateBlockData`,
`assertValidBlock`, `MAX_BLOCK_DATA_BYTES`) but validates against
`fieldsToZod(config.fields, { closed: true })`, cached per key, with no
database read. An unknown key is a `UserError` (`Unknown component
"x"`), as today. A collection `blocks` field validates each item in
its Zod schema (a union over the allowed keys), so `blocks.ts` and its
async pass go away.

The page editor lists blocks from `blockConfigs` instead of
`prisma.component.findMany`, and `addBlock` takes a `key`: it
validates, upserts the `Component` row by key, then creates the
`Block`.

## 4. Database

Two migrations, in different phases (different deploys):

```sql
-- phase 2: block_component_schema_optional (old code still reads it)
ALTER TABLE "Component" ALTER COLUMN "schema" DROP NOT NULL;

-- phase 4: drop_component_schema (nothing reads it any more)
ALTER TABLE "Component" DROP COLUMN "schema";
```

`prisma/seed.ts` stops writing `schema` in phase 2 and drops its
component upserts in phase 4 (rows are created on first use).

## 5. Changing a block's fields safely

Stored blocks keep the old shape whichever copy of the schema changes,
so a rename (`ctaHref` → `href`) is always a data migration. The
playbook, added to CLAUDE.md:

1. Change the config and add a Prisma migration in the **same PR**
   that rewrites the key in stored data. One SQL statement for
   `Block.data`, one for `blocks` fields inside `Document.data`.
   Milliseconds even for thousands of rows.
2. `prisma migrate deploy` runs in the Vercel build, before the new
   code serves traffic, so data and code switch together.
3. During the build (a few minutes) the old code renders the renamed
   data: the button disappears, nothing crashes. If that gap matters,
   first ship a component reading `href ?? ctaHref`, then the rename,
   then remove the fallback.

The safety net is `checkStoredContent()` in
`src/lib/content-check.ts`: it validates every `Block` and every
collection `Document` against the current code config and lists what
fails (with ids). It runs:

- as `npm run check:content`, in the CI e2e job after `db:seed`;
- in the Vercel build script, after `prisma migrate deploy` and before
  `next build`, so a deploy whose code doesn't match stored data never
  goes live.

## 6. Phased build order

1. **Shared fields and typed collections.** Move the field layer to
   `src/fields/`; `readonly` arrays; `DataOf`, `defineCollection`,
   `documentData`; text `format`; the `closed` option. Type tests and
   unit tests written first and failing. `posts` uses
   `defineCollection`; the `document.data` casts go. No behavior
   change.
2. **Blocks in code (deploy A).** `defineBlock`, the Hero and
   CardGrid configs, typed registry (the `any` goes), props from the
   configs, validation from code, page editor and `addBlock` on
   `blockConfigs`, collection `blocks` validated in Zod, and the
   `DROP NOT NULL` migration. Existing `block-validation` unit,
   integration and e2e tests must still pass with the same messages.
   Before merging, check that dev and production block data passes the
   new validator.
3. **Stored-content check.** `content-check.ts` (integration test
   first: a block with a renamed key fails it), `check:content`, the
   CI step and the build script step. The rename playbook goes into
   CLAUDE.md.
4. **Drop the column (deploy B).** The drop migration, seed cleanup,
   remove `ajv`. Update CLAUDE.md's "adding a new block type" steps
   (no seed row any more), and mark the superseded parts of
   BLOCK_VALIDATION_PLAN and URL_SAFETY_PLAN.
5. **Generated admin forms for block data.** The page editor renders
   `FieldInput`s from the block's fields instead of the JSON textarea,
   reusing the collection form parsing. Playwright test first: adding
   a Hero through the form.

## Open questions

- **Which database preview builds use.** Preview builds run the same
  `build` script, so the check reads whatever `DATABASE_URL` the
  Preview environment has, the database `migrate deploy` has already
  been migrating. That's not recorded anywhere in `docs/` and can't be
  seen from the repo. If Preview shares production's database, every
  PR's preview already applies that PR's migrations to production
  before merge, a bigger problem than this check; worth confirming in
  the Vercel dashboard (Settings → Environment Variables).
- **Strict collections:** blocks reject unknown keys, collections
  strip them (Zod's default). Making collections strict too would be
  consistent, but could reject data some client already sends. Leave
  as is unless a reason comes up.
- **Sharing types with `my-portfolio`.** A `packages/cms-types`
  workspace could export `BlockProps` and `CollectionData`.
  [MONOREPO_PLAN.md](MONOREPO_PLAN.md) defers shared packages until two
  sites need one; revisit then.
- **Blocks inside blocks** (a `blocks` field in a block config) are
  not supported by the types in §1, to avoid a recursive registry
  type. Add if a real block needs it.
- **Replacing `Block.componentId` with a `key` column** would make the
  `Component` table unnecessary. Not worth a data migration now.
