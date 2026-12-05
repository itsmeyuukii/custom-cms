# Relationships — Design Plan

Goal: a `relationship` field points at documents that exist, editors
pick its target from a list instead of typing ids, a referenced document
can't be deleted out from under the documents that use it, and the
public API can filter by a relationship and include the related
document, without ever showing unpublished content.

**Status: done (2026-12-05). All 5 phases complete.**

Phase 5 (2026-12-05): the public collection API filters by and
populates relationships. `src/collections/query.ts` (pure) parses
`?where[<field>]=<id>` and `?populate=<field>[,<field>]` against the
collection's top-level relationship fields: any other field is
`400 INVALID_FILTER` / `400 INVALID_POPULATE`, an empty id or a second
id for a single field is `INVALID_FILTER`, and `wherePattern` merges
every filter into one containment pattern (so they AND).
`src/collections/find.ts` has `listDocuments` (the page's ids and the
total by raw SQL, `data @> pattern::jsonb` only when there's a filter,
then the rows by `findMany`) and `populateDocuments` (one query per
target collection for the whole page, published targets only, and
none at all when `hasReadAccess` refuses that collection; a single
field becomes the target's JSON or `null`, a `many` field keeps its
found targets in stored order). The list and `[slug]` routes use them;
`where` is list-only, since a slug already names one document. The
open question on pagination is closed too: `src/lib/pagination.ts`
refuses anything but a whole number of 1 or more for `page` and
`pageSize` (`400 INVALID_PAGINATION`) on the collection and pages
lists, and still caps `pageSize` at 100. PROJECT_PLAN §6 documents the
parameters.

Tests written first: `src/lib/pagination.test.ts` and
`src/collections/query.test.ts` (modules missing), and
`src/collections/find.int.test.ts` (module missing: published-only
list and total, a single and a `many` filter ANDed together, populate
returning a published target and `null` for a draft, a missing id and
a collection the caller can't read, a populated document keeping its
own ids). Checked against real data: a production build on the test
database, with a published and a draft category and three posts.
`/api/v1/posts?where[category]=<published>` returned only the
published post using it (total 1, not the draft post);
`&populate=category` returned that category's document;
`/api/v1/posts/<slug>?populate=category` on the post whose category is
a draft returned `category: null`. `where[title]`, `populate=body`,
`page=abc` and the pages list's `pageSize=-5` each returned 400 with
their code, and `pageSize=500` came back as 100. `EXPLAIN` shows the
filter as a plain `data @> '{"category": ...}'`; at the test
database's size the planner prefers the existing `(collection,
status)` index and filters on it, and with that index dropped (in a
rolled-back transaction) it uses `Document_data_idx`. Full chromium
suite: 33 passed, 1 skipped.

Phase 4 (2026-12-05): relationship fields are picked from a select.
`relationshipOptions(fields, data)` (`src/collections/options.ts`)
returns each top-level relationship field's choices, keyed by field
name: one query per target collection (fields that share a target share
its list), any status, named by `documentTitle` and ordered by that
name in SQL (`COALESCE(data->>titleField, slug, id)`), `LIMIT 500`.
`FieldInput` takes them as `options`: a single relationship is a
`Select` with "None" first, a `many` one a `Select multiple`, and each
option reads `Title`, `Title (Draft)` or `Title (Archived)`. A stored
id with no document stays selected as `Missing ("<id>")`, so saving
the form unchanged reports it. `parseFormData` reads relationships
like `select` fields (`getAll` for `many`). The collection new/edit
pages and the page editor's block form load the options server-side,
with no client JavaScript.

Three refinements of §4, made while building it: a required relationship gets a
disabled "Select…" first option (as `select` fields do) rather than no
empty option, so a new form doesn't silently pre-pick the first
document; `relationshipOptions` also loads the targets `data` already
holds, so a stored target past the 500 limit shows by name instead of
as missing; archived targets are marked like drafts. The e2e test that
typed `no-such-category` into the old text box is gone: the select
can't submit an id it doesn't offer, and `references.int.test.ts`
still covers a missing id on write.

Tests written first: `FieldInput.test.tsx` (5 failed: no "Category"
combobox), the `many` case in `src/collections/formData.test.ts`
(failed: only the first picked id was read) and
`src/collections/options.int.test.ts` (module missing). The
Playwright spec `e2e/categories.spec.ts`, rewritten to pick from the
list, was run against a production build of the old code first: both
picker tests failed (no combobox). Checked against real data: with the
new build, an editor creates a category, sees it offered as
`<name> (Draft)` on a new post, picks it, and after a reload the post's
Category still shows that category, by id and by label. The spec
passed 15 of 15 runs (`--repeat-each=5`). The full chromium suite
passed except `auth.spec.ts` "logging out ends the session", the known
flake (phases 2 and 3), which passed on a rerun with the form specs.
The new-post visual baseline changed (the Category input), regenerated
on CI's Linux runner and reviewed before committing.

Phase 3 (2026-12-05): `referencePaths(fields, to)` and
`containmentPattern(path, id)` in `src/fields/references.ts` turn the
fields into one JSONB pattern per place a reference to a collection can
sit (`{"category": id}`, `{"tags": [id]}`,
`{"credits": [{"person": id}]}`,
`{"content": [{"component": "quote", "data": {"by": id}}]}`), with a
blocks field's `allow` respected. `findReferrers` in
`src/lib/references.ts` runs one `data @> p1 OR data @> p2 ...` query
per collection and per block type (page blocks joined to their page's
title). `assertNotReferenced` locks the target `FOR UPDATE`, then
refuses with `Can't delete: used by Post "Hello" and Page "Home"
(block). Remove those references first.` (first five named, then "and N
more"). `deleteDocument` runs it and the delete in one transaction, and
the admin's Delete button is now an `ActionForm`, so the refusal shows
inline. Other failures (deleting twice) still reach the error screen.
`documentTitle(config, document)` (`src/collections/title.ts`) names
documents: titleField, else slug, else id. Migration
`data_gin_indexes` adds `jsonb_path_ops` GIN indexes on
`Document.data` and `Block.data`.

Tests written first: `referencePaths`/`containmentPattern` unit tests
(functions missing) and `src/lib/referrers.int.test.ts` (6 failed:
direct, `many`, collection-blocks and page-block referrers; the
message; and both orders of a concurrent write and delete, where the
second transaction is shown to block on the first's lock and then
refuse, or find no target). `title.test.ts` was added with the helper.

Checked against real data: `EXPLAIN` (with sequential scans off, the
tables being tiny) shows the block query on `Block_data_idx`, and the
`OR`ed document patterns as a `BitmapOr` over `Document_data_idx`. With
the collection filter, the planner chose the existing
`(collection, slug)` index instead, which is cheaper at this size. A
Playwright test in `e2e/categories.spec.ts` has an admin create a
category and a post that uses it. Deleting the category shows the
refusal naming the post, and the category is still there after a
reload. Once the post's Category is cleared, the delete goes through.
That spec passed 20 of 20 repeated runs, and the full suite passed
(34) on one run. Other runs hit failures only at login or logout steps
of tests this phase doesn't touch (`auth.spec.ts` logout,
`admin-forms`/`rbac`/`pages` logins), under parallel load. That's the
existing flake noted in phase 2, and CI's one retry hides it there.

One deviation: Prisma named the migration by UTC time
(`20261204221901_...`), which sorts before the hand-written
`20261205...` migrations already in production. It was renamed to
`20261205100000_data_gin_indexes` (and the dev and test databases'
`_prisma_migrations` rows updated), so a fresh database applies it
last. See PROJECT_PLAN §7.

Phase 2 (2026-12-05): `collectReferences(fields, data)` in
`src/fields/references.ts` lists every relationship id in a piece of
data with its path (`category`, `tags.1`, `credits.0.person`,
`content.0.data.by` through a block's config), skipping values of the
wrong shape. `src/lib/references.ts` has `missingReferences` (one query
per target collection, optionally `FOR SHARE`), `describeMissing`
(`category: no Category with id "x"`) and `assertReferencesExist(tx,
fields, data)`. `createDocument`, `updateDocument` and `addBlock` now
run the check and their write in one `prisma.$transaction`, with the
targets locked. `checkStoredContent` also reports dangling ids, on
rows that pass validation, with one existence query per collection
for the whole run. Tests written first: `src/fields/references.test.ts`
(module missing), `src/lib/references.int.test.ts` (module missing: a
draft target is accepted, a missing id or one from another collection
is rejected, every missing id in a `many` field is listed) and a
dangling-reference case in `content-check.int.test.ts` (failed: not
reported). One deviation: `referencePaths` moves to phase 3, the only
phase that uses it (for the delete-time containment queries), rather
than shipping unused here.

Checked against real data: a new Playwright test in
`e2e/categories.spec.ts` saves a post whose Category is
`no-such-category` through the real form. The editor sees
`category: no Category with id "no-such-category"`, keeps the input,
and no post is created. The full suite passed on a production build
(33, 1 skipped) except `auth.spec.ts` "logging out ends the session".
That test fails about 3 runs in 5 locally on its own, and neither it
nor its `logout` helper has changed since #41, so it's an existing
flake, left for its own fix. The build's content check passed on the
test database.

Phase 1 (2026-12-05): the `categories` collection
(`src/collections/categories.ts`: name, slug, description,
`titleField: "name"`) is registered, so it gets the admin screens and
`/api/v1/categories` like posts. `CollectionConfig` takes `titleField`
(posts: `"title"`), not read anywhere yet: the picker and referrer
messages use it in later phases. Posts gain an optional `category`
relationship to `categories`, still entered as an id in this phase.
`configProblems(collections, blocks)` in
`src/collections/config-check.ts` reports a relationship whose `to`
isn't registered (at any depth in array fields, and in block configs)
and a `titleField` that isn't a text field. A unit test runs it over
the real registry. Migration `categories_permissions` adds
`categories:create`, `categories:edit` and `categories:delete` and
grants them like `posts:*` (Admin all, Editor create and edit), and
the seed has the same keys and grants for fresh databases. Tests
written first: `config-check.test.ts` (module missing) and the type
tests for posts' `category` and the categories data type (4 type
errors). New Playwright spec `e2e/categories.spec.ts`: an editor
creates a category and sets its id on a post; a viewer sees Categories
without a "New" button. Checked against real data: the migration
granted exactly Admin create/edit/delete and Editor create/edit on the
dev and test databases, and `migrate dev` reported no drift. The full
Playwright suite passed on a production build (32, 1 skipped). The
stored post's `category` held the draft category's id, and
`/api/v1/categories` listed nothing and returned 404 for that draft's
slug. The sidebar gained "Categories", so every admin visual baseline
changed; they were regenerated on CI's Linux runner (never on Windows)
and reviewed before committing.

Follow-up named in [TYPED_CONFIG_PLAN.md](TYPED_CONFIG_PLAN.md), which
types a relationship as `string` / `string[]` but left its input,
existence and API untouched.

## The problem

`RelationshipField` (`{ type: "relationship", to: "<collection slug>",
many?: boolean }`) has existed since the Collections system, but:

- **Nothing checks the target.** Validation accepts any string
  ([COLLECTIONS_PLAN.md](COLLECTIONS_PLAN.md) §3 deferred it: "needs a DB
  lookup, not schema validation"). A typo, a deleted document or a
  document from the wrong collection is stored without complaint.
- **The admin input is a text box of ids** (one per line for `many`).
  Editors would have to copy cuids from another screen.
- **Deleting a document leaves dangling ids** in every document that
  referenced it.
- **The API only returns the ids.** A client wanting a post's category
  makes a second call per post, and can't ask for "posts in category X".
- **Nothing uses it.** `posts` is the only collection and has no
  relationship field, so none of the above has ever been exercised.

## Decisions

Agreed 2026-12-05:

- **Ids stay in `Document.data`** (agreed over a `DocumentRelation`
  join table). Validation, the stored-content check, serialization and
  typed reads all keep working on one JSON shape, and there's no second
  copy for every write path and data migration to keep in sync. Lookups
  use JSONB containment (`data @> '{"category":"<id>"}'`) backed by a
  GIN index. Existence and delete rules are enforced by the app, inside
  the write's transaction, with row locks so concurrent writes can't
  slip past them (§3).
- **The API returns ids, with opt-in populate** (agreed over ids-only).
  `?populate=category` replaces the id with the related document, one
  level deep. A target that isn't published, or whose collection the
  caller can't read, becomes `null` (or is dropped from a `many` list),
  so populate can never leak what the target's own endpoint wouldn't
  return. `?where[category]=<id>` filters a list.
- **A `categories` collection is the first consumer** (agreed over a
  `many` tags collection or none). `posts` gets an optional `category`
  relationship. `many` is covered by unit and integration tests with
  test-only configs.
- **Deleting a referenced document is refused** (agreed over removing
  the references or allowing dangling ids). The editor gets a form
  error naming what uses it, and removes those references first. No
  document changes without its editor opening it.
- **Drafts can be picked.** Existence means "a document of the `to`
  collection exists", any status: an editor can prepare a post and its
  new category together. Publishing is what the public sees, and
  populate checks it.

## How this relates to what already exists

- **Field layer** (`src/fields/`, TYPED_CONFIG_PLAN): the
  `RelationshipField` type and `DataOf` typing are unchanged. Zod
  validation stays structural (synchronous, no database); the existence
  check is a separate async step run by the write actions (§2).
- **Collection actions** (`src/collections/actions.ts`): create and
  update gain the existence check; delete gains the referrer check. The
  role/permission check still comes first.
- **Blocks**: a block config may declare `relationship` fields too
  (none does yet). `addBlock` runs the same existence check, and the
  referrer search covers `Block.data` and `blocks` fields inside
  documents. Populating relationships inside blocks is out of scope
  (open questions).
- **Stored-content check** (`src/lib/content-check.ts`, TYPED_CONFIG
  phase 3): also reports dangling ids, so a deploy fails on them.
- **Admin forms** (`FieldInput`, `parseFormData`): the relationship
  input becomes a select; parsing changes from newline-separated text
  to `getAll`. Relationship fields nested in `array`/`blocks` fields
  stay ids inside the JSON textarea, like the rest of that JSON.
- **Public API** (`/api/v1/[collection]`, `[slug]`): gains `where` and
  `populate`. `documentToJson` is unchanged for ids. Published-only and
  the `pageSize` cap stay.
- **RBAC**: `categories` gets its own `categories:*` permissions, added
  by a migration so production gets them on deploy, not only by seed.
- **The portfolio app** reads pages only; unaffected.

## 1. Config and the first consumer

```ts
// src/collections/types.ts
export interface CollectionConfig {
  // ...
  /** The field shown for a document in pickers and referrer messages.
   *  Defaults to slugField, then the id. */
  titleField?: string;
}

// src/collections/categories.ts
export const categories = defineCollection({
  slug: "categories",
  label: "Category",
  labelPlural: "Categories",
  slugField: "slug",
  titleField: "name",
  access: {
    read: "public",
    create: ["categories:create"],
    update: ["categories:edit"],
    delete: ["categories:delete"],
  },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "slug", type: "text", required: true, unique: true },
    { name: "description", type: "textarea" },
  ],
});

// posts: one new optional field
{ name: "category", type: "relationship", to: "categories" },
// and titleField: "title"
```

A unit test over `collectionRegistry` and `blockConfigs` asserts every
relationship's `to` names a registered collection (and every
`titleField` a declared text field), so a typo fails CI rather than
every write.

Migration `categories_permissions` inserts `categories:create`,
`categories:edit`, `categories:delete` (group "Categories") with
`ON CONFLICT DO NOTHING`, and grants them to the existing `admin` role
(all three) and `editor` role (create, edit), mirroring `posts:*`. Ids
come from `gen_random_uuid()::text`. On a fresh database the roles
don't exist yet when migrations run, so `prisma/seed.ts` gets the same
keys and grants (upserts).

## 2. Existence check on write

```ts
// src/fields/references.ts
export type ReferencePath = {
  to: string; // target collection slug
  many: boolean;
  path: readonly string[]; // e.g. ["category"], ["content", "*", "data", "author"]
};

/** Every relationship field in `fields`, at any depth (array items,
 *  blocks items' data, through blockConfigs), as a path. */
export function referencePaths(fields: readonly Field[]): ReferencePath[];

/** The ids `data` holds at each path, grouped by target collection. */
export function collectReferences(
  fields: readonly Field[],
  data: unknown,
): Map<string, Set<string>>;
```

```ts
// src/lib/references.ts (database)
/** Throws a UserError naming each field whose target doesn't exist in its
 *  `to` collection. Locks the targets FOR SHARE in `tx`, so a concurrent
 *  delete waits for this write (or this write sees the delete). */
export async function assertReferencesExist(
  tx: Prisma.TransactionClient,
  fields: readonly Field[],
  data: unknown,
): Promise<void>;
```

One query per target collection:
`SELECT id FROM "Document" WHERE collection = $1 AND id = ANY($2) FOR
SHARE`. Message: `category: no Category with id "x"` (field label, the
target's `label`). `createDocument`, `updateDocument` and `addBlock`
wrap the check and the write in one `prisma.$transaction`.

## 3. Delete protection

```ts
// src/lib/references.ts
export type Referrer =
  | { kind: "document"; id: string; collection: string; title: string }
  | { kind: "block"; id: string; pageId: string; pageTitle: string };

/** Documents and blocks whose data references document `id`. */
export async function findReferrers(
  tx: Prisma.TransactionClient,
  target: { id: string; collection: string },
): Promise<Referrer[]>;
```

From every registered collection's and block's `referencePaths` with
`to === target.collection`, build one containment pattern per path:
`["category"]` → `{"category": "<id>"}`, a `many` field →
`{"tags": ["<id>"]}`, a path through an array or blocks field →
`{"content": [{"data": {"author": "<id>"}}]}`. Containment matches
nested arrays of objects, so one `@>` per path covers every depth. The
document query adds `collection = <that collection>`; block paths query
`Block.data` (joined to `Component.key`).

`deleteDocument` becomes: permission check, then in one transaction
`SELECT ... FOR UPDATE` the target, `findReferrers`, refuse with a
`UserError` if any (`Used by 3 documents: Post "Hello", Post "Intro",
Page "Home" (block). Remove those references first.`, first 5 named),
else delete. With the writer's `FOR SHARE` lock from §2, either the
write commits first (and the delete then sees the referrer) or the
delete commits first (and the write then sees no target). Neither
interleaving leaves a dangling id.

Index, by migration (Prisma schema `@@index([data(ops: JsonbPathOps)],
type: Gin)` on `Document` and `Block`): `jsonb_path_ops` supports `@>`
only, which is all this needs. The phase checks with `EXPLAIN` that the
containment queries use it.

## 4. Admin picker

`FieldInput` takes an optional `options` prop for relationship fields:
`{ id: string; title: string; status: ContentStatus }[]`. Pages that
render a form (`/admin/[collection]/new`, `[id]`, and the page editor's
block form) load them server-side with
`relationshipOptions(fields)` (`src/collections/options.ts`): one
`findMany` per top-level relationship field's `to` collection, ordered
by title, `take: 500`.

- Single: a `Select` with an empty "None" option (or no empty option
  when `required`), each option `Title` or `Title (Draft)`.
- `many`: a `Select multiple`, like `select` fields with `many`.
- A stored id with no matching option (shouldn't happen after §2, but
  old data) renders as `Missing (<id>)`, selected, so saving the form
  unchanged surfaces the existence error instead of silently dropping
  it.
- `parseFormData`: `many` relationship reads `getAll`, matching
  `select`.

Server-rendered, no client JS. Past 500 targets a searchable combobox
is needed (open questions).

## 5. Public API

`GET /api/v1/[collection]` and `[collection]/[slug]`:

- `?where[<field>]=<id>`: only top-level relationship fields of that
  collection; anything else is `400 INVALID_FILTER`. Several `where`
  params AND together. Implemented as `data @> {...}` (a single field
  `{"category": id}`, a `many` field `{"tags": [id]}`), still with
  `status: "PUBLISHED"` and the collection's read access.
- `?populate=<field>[,<field>]`: top-level relationship fields only,
  else `400 INVALID_POPULATE`. One query per target collection for the
  whole page of results (no N+1): `status: "PUBLISHED"`, ids in the set,
  and only if `hasReadAccess(session, targetConfig)`. A single field
  becomes the target's `documentToJson` or `null`; a `many` field keeps
  only the found targets, in stored order. Populated documents keep
  their own relationship fields as ids (depth 1).

Prisma's `Json` filters (`path` + `equals` / `array_contains`) may not
compile to `@>`, which is what the GIN index serves. The phase checks
the generated SQL with `EXPLAIN`; if it isn't `@>`, the `where` lookup
uses `$queryRaw` (a typed `Prisma.sql` fragment) for the matching ids,
and the existing `findMany` for the page.

## 6. Stored-content check

`checkStoredContent()` also runs `collectReferences` on every block and
document, and checks every referenced id exists in its `to` collection
(one query per collection for the whole run, not per row). A dangling
id is reported like any other problem (`category: no Category with id
"x"`), so a deploy whose data has one fails until it's fixed.

## 7. Phased build order

1. **Categories, permissions, `titleField`.** The `categories`
   collection, `titleField` on both collections, posts' `category`
   field, the `categories_permissions` migration and seed, and the
   registry test (written first: a config with `to: "nope"` fails it).
   The admin input is still the id text box. Check: production gets the
   permissions on deploy; an editor can create a category and set it on
   a post.
2. **Existence on write.** `referencePaths`, `collectReferences`
   (unit tests first, including `many`, arrays and blocks),
   `assertReferencesExist` (integration test first: a missing id, an id
   from another collection, a draft target that's allowed) in the
   collection actions and `addBlock`, and dangling ids in the
   stored-content check.
3. **Delete protection.** `findReferrers` (integration tests first: a
   direct reference, a `many` reference, one inside a block, the
   concurrent write-versus-delete case from §3 with two transactions),
   the GIN index migration with an `EXPLAIN` check, and `deleteDocument`
   refusing with the referrers named. Playwright: deleting a used
   category shows the error.
4. **Picker.** `relationshipOptions`, `FieldInput` options,
   `parseFormData` `getAll`. Playwright test first: picking a category
   on a post and seeing it saved; a draft category shows "(Draft)".
5. **API filter and populate.** Integration tests first: `where`
   returns only matching published posts; `populate` returns a
   published category, `null` for a draft one, `null` for a target in a
   collection the caller can't read; a bad field name is a 400. Update
   PROJECT_PLAN §6 with the query parameters.

## Open questions

- **Populate inside blocks.** A page's blocks could hold relationship
  ids, and the page API returns block data as stored. Populating them
  (and the public renderer resolving them) waits for a block that
  actually has a relationship.
- **A searchable picker** past 500 targets needs a client combobox
  backed by an admin-only search endpoint. Not needed until a
  collection gets that big.
- **`upload` fields** reference `Media` rows with the same problems
  (no existence check, an id text box, deletes that dangle). The same
  `referencePaths` approach would cover them, with `Media` as the
  target table. Planned in
  [UPLOAD_REFERENCES_PLAN.md](UPLOAD_REFERENCES_PLAN.md).
- **Reverse lookups in the API** ("the category, with its posts"):
  `where` on the posts endpoint already answers it in one extra call.
  Add only if a client needs it.
- **Ordering by a related field** (posts sorted by category name) isn't
  supported by containment lookups. Not planned.
- ~~**The list endpoints don't validate `page`/`pageSize`**~~: fixed in
  phase 5 (`src/lib/pagination.ts`, `400 INVALID_PAGINATION`).
