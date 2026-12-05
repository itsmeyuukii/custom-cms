# Upload References — Design Plan

Goal: an `upload` field points at a `Media` row that exists, editors
pick the image from thumbnails instead of typing an id, an image can't
be deleted while a document uses it, and the public API can include the
image's URL and alt text, using the machinery
[RELATIONSHIPS_PLAN.md](RELATIONSHIPS_PLAN.md) built for documents.

**Status: done (2026-12-06). All 4 phases complete.**

Phase 4 (2026-12-06): `?populate=` takes upload fields.
`populatableField` (`src/collections/query.ts`) accepts a top-level
relationship or upload field, so `parsePopulate` takes
`?populate=cover` mixed freely with relationships, and anything else is
`400 INVALID_POPULATE` "not a relationship or upload field".
`?where[cover]` stays refused (`relationshipField` is unchanged).
`populateDocuments` (`src/collections/find.ts`) loads every image the
page names in one `media.findMany` that selects only `id`, `url`,
`alt`, `filename`, `mimeType` and `size`, so `uploaderId` can't leak,
and replaces each id with that object or `null`. Tests written first:
in `query.test.ts` the two refusal messages and "takes upload fields,
mixed with relationships" failed (3 of 16) against the old code; in
`find.int.test.ts` "returns the image's public fields, and null for a
missing one" and "populates uploads and relationships together" failed
(2 of 11), while the test that an unpopulated upload stays an id
already passed. Real check on a production build against
`custom_cms_test`: a published post with a cover returned the image
object from `/api/v1/posts/<slug>?populate=cover` and from the list
endpoint, the plain id without `populate`, `null` once its cover named
a missing id, `400 INVALID_FILTER` for `?where[cover]=x` and
`400 INVALID_POPULATE` for `?populate=title`.

Phase 3 (2026-12-06): upload fields are picked from thumbnails.
`mediaOptions(fields, data)` (`src/collections/options.ts`) returns
the newest 48 images (`createdAt` then id, descending) plus any image a
top-level upload field in `data` already holds, in one or two queries,
and none at all when the form has no top-level upload field.
`FieldInput` takes them as `media` and renders an upload as a
`<fieldset>` whose `<legend>` is the field label: "None" first (unless
required), then one tile per image, each a radio named by its filename
with the thumbnail as decoration (`alt=""`), and a checked
`Missing ("<id>")` tile for a stored id with no image. Below the grid,
a link to the Media page says unsaved changes are lost. The collection
new/edit pages and the page editor's block form load the images
server-side; there's still no client JavaScript, and `parseFormData`
didn't change (a radio group submits one value).

One detail beyond §4: each radio is transparent and stretched over its
whole tile, rather than visually hidden. A visually hidden radio sits
under its label, which takes the click (Playwright's `check()` timed out
on "label intercepts pointer events"); stretched over the tile, the
radio itself is what's clicked, and keyboard focus shows as a ring on
the tile. A screenshot of the grid confirmed the checked and focused
states and arrow-key selection. The e2e Media rows' cleanup moved from
`try`/`finally` into an `afterEach` hook (`trackCleanUp` in
`e2e/media-fixtures.ts`): a test that timed out left its row behind,
because the page is torn down before `finally` completes.

Tests written first: `src/collections/media-options.int.test.ts`
(function missing: newest first up to the limit, a stored image past
the limit, nothing without an upload field), five upload cases in
`FieldInput.test.tsx` (None, the stored image checked, required,
Missing, disabled), and Playwright: a new "editor picks a post's cover
from the library" test, with the phase 2 test now picking instead of
typing. Both failed on a build of the old code (no Cover group). The
media spec passed 25 of 25 runs (`--repeat-each=5`), and the full
chromium suite passed twice (36, 1 skipped). The new-post visual
baseline changed (Cover is now "None" and the Media page link),
regenerated on CI's Linux runner and reviewed.

Phase 2 (2026-12-06): an image in use can't be deleted.
`findReferrers` and `assertNotReferenced` (`src/lib/references.ts`)
take a tagged `DeleteTarget` (`{ kind: "document"; id; collection }` or
`{ kind: "media"; id }`); for Media they lock the `Media` row `FOR
UPDATE` and search every collection's and block type's upload paths,
at any depth. `deleteMediaRow(id)` (`src/lib/media.ts`) runs the check,
then deletes the row and returns its URL, in one transaction, and an
already-deleted image is a plain error (the error screen), not a form
error. `deleteMedia` now deletes the row first and the file after the
commit, logging (not showing) a failed file delete. The Media page's
Delete is an `ActionForm` per image, so `Can't delete: used by Post
"Hello". Remove those references first.` shows beside it.
`deleteDocument` passes a document target.

One addition to §3: the file is deleted only when its URL is on Vercel
Blob (`isBlobUrl`, new in `src/lib/url-safety.ts`, with
`isAllowedImageUrl` now built on it). The §6 test rows point at
`/next.svg`, and locally `next start` loads `.env`'s real Blob token, so
without the guard every e2e run sent a real delete request for
`next.svg` to the store. Those requests could match nothing (uploads
get a random suffix, and a missing path is ignored), but test rows must
not reach the store at all. See PROJECT_PLAN §7.

Tests written first: `src/lib/media.int.test.ts` (module missing:
referrers at the top level, in an array item, in a collection's blocks
and in a page block; the refusal naming the album; an unused image
deleted with its URL returned; a missing image not a form error; and a
concurrent write and delete in both orders, each shown to wait for the
other's lock), `isBlobUrl` cases in `url-safety.test.ts` (function
missing), and a Playwright test in `e2e/media.spec.ts` using the §6
helper (`e2e/media-fixtures.ts`), run against a production build of
the old code first: no refusal was shown. Checked against real data:
with the new build, an admin gives a post a real image as its cover,
the image's Delete shows the refusal naming the post and the image
survives a reload, and once the post's cover is cleared the delete
goes through; the server log shows the guard skipping the Blob call.
The media spec passed 20 of 20 runs (`--repeat-each=5`), and the full
chromium suite passed twice (35, 1 skipped).

Phase 1 (2026-12-06): a reference's target is tagged
(`ReferenceTarget = { kind: "document"; collection } | { kind:
"media" }` in `src/fields/references.ts`). `collectReferences` and
`referencePaths` treat an `upload` field as a single reference to
Media, at any depth (array items, blocks), and a relationship as
before. `missingReferences` (`src/lib/references.ts`) adds one
`SELECT id FROM "Media" WHERE id = ANY(...)` query (`FOR SHARE` when
locking) beside the per-collection ones, and `describeMissing` reads
`cover: no Media with id "x"`. `findReferrers` passes a document target
(Media referrers are phase 2). So `assertReferencesExist` (collection
writes, `addBlock`) and the build's stored-content check cover uploads
with no change of their own. Posts gain `{ name: "cover", type:
"upload" }`, still the id text box.

Tests written first: `src/fields/references.test.ts` (5 failed: the
reference shape, and uploads at the top level, in an array item and in
a block were not found), the upload cases in
`src/lib/references.int.test.ts` (3 failed: a missing image, a
document's id given as an image, and the `FOR UPDATE NOWAIT` that must
fail while a write holds the image), a dangling cover in
`content-check.int.test.ts` (failed: not reported), and posts' `cover`
in `types.test.ts` (a type error). Checked against real data: a
production build on the test database, a real `Media` row, and an
editor saving posts through the admin form. Cover `no-such-image` was
refused with `cover: no Media with id "no-such-image"` and nothing was
saved; the real image's id was saved. The rows were deleted
afterwards. Full chromium suite: 34 passed, 1 skipped. The new-post
visual baseline gained the Cover field, regenerated on CI's Linux
runner and reviewed.

Follow-up named in RELATIONSHIPS_PLAN's open questions ("`upload`
fields reference `Media` rows with the same problems").

## The problem

`UploadField` (`{ type: "upload" }`, "references an existing Media row
by id") has existed since the Collections system, and has every gap
relationships had before their plan:

- **Nothing checks the target.** Validation is `z.string()`. A typo or
  a deleted image's id is stored without complaint.
- **The admin input is a text box** with the placeholder "A Media id".
  Editors would have to copy cuids from the Media screen, and can't see
  which image they chose.
- **Deleting media leaves dangling ids**, and `deleteMedia` deletes the
  file from Vercel Blob _before_ the database row, so any refusal added
  after that line would come too late: the file would already be gone.
  Its errors also reach the admin error screen, since its form is a
  plain `<form>`, not an `ActionForm`.
- **The API returns the bare id.** A client wanting the image needs its
  URL, and there's no Media endpoint to look it up.
- **Nothing uses it.** No collection or block declares an `upload`
  field. Card Grid's card image is a URL text field (`imageUrl`,
  `format: "image-url"`), not a Media reference.

## Decisions

Agreed 2026-12-06:

- **Posts get an optional `cover` image as the first consumer** (agreed
  over migrating Card Grid's `imageUrl`, or both). Small, no data
  migration, exercised in the admin and through `?populate=cover`.
  Card Grid stays a URL field: moving it would need its stored URLs
  mapped to Media ids (a URL not in the library has no target) and the
  public page renderer to look Media up inside blocks, which
  RELATIONSHIPS_PLAN deferred for relationships too (open questions).
- **The picker is a thumbnail grid of radio buttons** (agreed over a
  select of filenames). Each choice is the image and its filename, plus
  "None". Still server-rendered with no client JavaScript.

Carried over from RELATIONSHIPS_PLAN, for the same reasons, rather than
decided again:

- **Ids stay in `Document.data`** (and `Block.data`), found with JSONB
  containment on the existing `jsonb_path_ops` GIN indexes. No join
  table.
- **Deleting media that's in use is refused**, naming what uses it.
- **Existence is checked inside the write's transaction**, with the
  target row locked `FOR SHARE`, and the delete locks it `FOR UPDATE`,
  so a concurrent write and delete can't leave a dangling id.

Media has no draft/published status, and its files are already public
Blob URLs. So "exists" is the whole existence rule, and populate has no
status filter for Media (§5).

## How this relates to what already exists

- **References** (`src/fields/references.ts`, `src/lib/references.ts`):
  a reference's target is a collection today (`to: string`). It becomes
  a tagged target, so `collectReferences`, `referencePaths`,
  `missingReferences`, `findReferrers` and the stored-content check
  handle Media with the same code paths (§1). Everything that calls
  them for relationships keeps working unchanged.
- **Collection and block writes** (`createDocument`, `updateDocument`,
  `addBlock`) already call `assertReferencesExist`; they pick up upload
  fields without changes.
- **Media actions** (`src/app/admin/media/actions.ts`): `deleteMedia`
  gains the referrer check and a new order (row, then file), and its
  form becomes an `ActionForm` (§3). `uploadMedia` is unchanged.
- **Admin forms** (`FieldInput`, `parseFormData`): the upload input
  becomes the thumbnail grid. The page loads its choices, as it loads
  relationship options since RELATIONSHIPS_PLAN phase 4 (§4).
- **Public API** (`src/collections/query.ts`, `find.ts`): `populate`
  accepts top-level upload fields as well as relationships (§5).
- **CSP**: `img-src` already allows this site and Vercel Blob
  ([URL_SAFETY_PLAN.md](URL_SAFETY_PLAN.md)), so admin thumbnails need
  no change.
- **RBAC**: no new permissions. Picking an image is reading the
  library, which any admin user can already see; deleting stays
  `media:delete`.

## 1. A reference's target

```ts
// src/fields/references.ts
export type ReferenceTarget =
  { kind: "document"; collection: string } | { kind: "media" };

export type Reference = { target: ReferenceTarget; id: string; path: string };

/** Every place in data shaped by `fields` that can reference `target`. */
export function referencePaths(
  fields: readonly Field[],
  target: ReferenceTarget,
  blocks?: Blocks,
): ReferencePath[];
```

`collect` treats an `upload` field like a single relationship whose
target is `{ kind: "media" }`. `paths` matches `upload` fields when
the target is Media. `containmentPattern` is unchanged: the pattern
doesn't depend on what the id points at.

`missingReferences` groups by target: one
`SELECT id FROM "Document" WHERE collection = $1 AND id = ANY($2)` per
collection as now, plus one `SELECT id FROM "Media" WHERE id = ANY($1)`
(both `FOR SHARE` when locking). `describeMissing` reads
`cover: no Media with id "x"`.

The tagged target, rather than a reserved `to: "media"`, means no
collection slug is off limits and the compiler finds every place that
assumed a collection.

## 2. Existence on write and in the stored-content check

`posts` gains `{ name: "cover", type: "upload" }`. Because
`assertReferencesExist` and `checkStoredContent` both go through
`collectReferences` and `missingReferences`, §1 is all they need: a
write naming a missing image is refused with the message above, and a
dangling Media id in stored data fails the build's content check.

## 3. Delete protection

```ts
// src/lib/references.ts
export async function findReferrers(
  tx: Prisma.TransactionClient,
  target:
    | { kind: "document"; id: string; collection: string }
    | { kind: "media"; id: string },
  configs?: Configs,
): Promise<Referrer[]>;
```

The referrer search already walks every collection and block type's
reference paths. It now asks for the paths to the given target, so a
Media target finds `upload` fields at any depth, inside array and
blocks fields too, with no new query shape.

The core moves out of the server action so it can be tested against a
real database:

```ts
// src/lib/media.ts
/** Refuses if anything uses the image; else deletes the row and returns its URL. */
export async function deleteMediaRow(id: string): Promise<{ url: string }>;
```

Inside one transaction: `SELECT ... FROM "Media" WHERE id = $1 FOR
UPDATE`, `findReferrers`, refuse with a `UserError` (`Can't delete:
used by Post "Hello". Remove those references first.`, the same
message as documents), else delete the row. `deleteMedia` then:

1. `requirePermission("media:delete")`, as now.
2. `deleteMediaRow(id)`.
3. After the commit, `del(url)` from Vercel Blob. A failure here is
   logged and not shown: the row is gone, so nothing can reference the
   file any more, and an orphaned file costs storage, not correctness.
   Deleting the file first (today's order) would instead leave a row
   pointing at nothing if the database step failed.

The Media page's delete button becomes an `ActionForm` per item, so the
refusal shows beside that image, like the document Delete button since
RELATIONSHIPS_PLAN phase 3.

## 4. Admin picker

```ts
// src/collections/options.ts
export type MediaOption = {
  id: string;
  url: string;
  filename: string;
  alt: string | null;
};

/** The newest `limit` images, plus any `data` already holds. */
export async function mediaOptions(
  fields: readonly Field[],
  data?: Record<string, unknown>,
  { limit = 48 }?: { limit?: number },
): Promise<MediaOption[]>;
```

One query for the whole form, and none when it has no top-level upload
field. `FieldInput` takes `media?: readonly MediaOption[]` and renders
an upload field as a `<fieldset>` whose `<legend>` is the field label:

- a radio per image (`name` = field name, `value` = Media id), its
  label the thumbnail (`<img src={url} alt="">`, fixed size,
  `object-cover`) and the filename, so the accessible name is the
  filename;
- "None" first, checked when empty, or no "None" when the field is
  `required`;
- a stored id with no image stays as a checked `Missing ("<id>")`
  choice, so saving unchanged reports it (as relationships do);
- a link to the Media page to upload more (opens in the same tab; the
  form isn't saved first, open questions).

`parseFormData` needs no change: a radio group submits one value under
the field's name, like the text box did.

## 5. Public API populate

`parsePopulate` accepts top-level `upload` fields as well as
relationships (`?populate=cover`, mixed freely with relationship
fields). `populateDocuments` loads the page's Media ids in one query
and replaces each with:

```ts
{
  id: string;
  url: string;
  alt: string | null;
  filename: string;
  mimeType: string;
  size: number;
}
```

or `null` when the image doesn't exist. `uploaderId` and `createdAt`
are left out: who uploaded an image isn't public information. There's
no status filter: the documents are already published-only, and the
file's URL is public as soon as it's uploaded.

`?where[cover]=<id>` stays relationship-only (`400 INVALID_FILTER`):
nothing needs "posts with this cover", and it's one line to add later.

## 6. Testing without a Blob token

The existing upload test (`e2e/media.spec.ts`) skips in CI, which has
no `BLOB_READ_WRITE_TOKEN`. The picker and delete tests mustn't depend
on it, or CI never runs them. An e2e helper inserts a `Media` row with
Prisma (`e2e/` can import `src/lib/prisma.ts`, which has no path
aliases): uploader the seeded admin, `url` a same-origin image already
in `public/` (`/next.svg`), and a unique filename. It deletes its rows
afterwards, unless the test deleted them. Deleting such a row through
the real Media page works without a token, because the file delete
after the commit only logs its failure (§3).

## 7. Phased build order

1. **References to Media, and posts' `cover`.** The tagged
   `ReferenceTarget` through `collectReferences`, `referencePaths`,
   `missingReferences` and `describeMissing` (unit tests first: an
   upload at the top level, in an array item, in a block; integration
   test first: a missing Media id is refused, an existing one locked
   and accepted). Posts' `cover` field, still the id text box. The
   stored-content check reports a dangling Media id (integration test
   first).
2. **Delete protection.** `findReferrers` for Media and
   `deleteMediaRow` (integration tests first: a post's cover, an
   upload inside a block, the concurrent write-versus-delete case in
   both orders), the new delete order, and the inline refusal on the
   Media page. Playwright with the §6 helper: deleting a post's cover
   is refused naming the post, then works once the post lets go.
3. **Picker.** `mediaOptions` (integration test first: newest first,
   the limit, a stored image past it), the thumbnail grid in
   `FieldInput` (component test first: None, Missing, required),
   loaded by the collection forms and the page editor's block form.
   Playwright first: an editor picks an image for a post's cover and
   it's still chosen after a reload. The new-post visual baseline
   changes (from CI's artifact, never Windows).
4. **API populate.** `parsePopulate` and `populateDocuments` for upload
   fields (unit and integration tests first: the image's public
   fields, `null` for a missing one, no `uploaderId`). Update
   PROJECT_PLAN §6.

## Open questions

- **Card Grid's images as Media.** The more useful consumer on the
  public site, deferred (Decisions). Needs a data migration from URLs
  to ids and Media lookups in the block renderer (the same work as
  "populate inside blocks" in RELATIONSHIPS_PLAN).
- **Uploading from the picker.** Leaving the form for the Media page
  loses unsaved edits. An inline upload needs either a nested form
  (not allowed in HTML) or client JavaScript. Revisit when it's
  actually annoying.
- **Past 48 images** the grid shows only the newest. Paging or search
  in the picker needs client JavaScript or a page reload per page,
  like the relationship picker past 500.
- **Image dimensions.** `Media` doesn't store width and height, which
  a client needs to reserve space for an image. Worth adding when
  something renders covers.
- **`where` on upload fields** (§5), if a client ever needs it.
