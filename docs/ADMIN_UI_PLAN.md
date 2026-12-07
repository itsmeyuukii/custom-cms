# Admin UI — Design Plan

Goal: make the admin usable by anyone, not just the developer who
configured it. Every field gets a real form control (no JSON boxes).
A page is edited as one form, with its blocks inline, saved as a draft
or published. The layout is modelled on Payload CMS's admin, in light
and dark.

**Status: done (2026-12-07). All 5 phases complete.** Builds on
[ADMIN_THEME_PLAN.md](ADMIN_THEME_PLAN.md) (done): its components in
`src/components/ui/` stay, restyled through theme tokens.

Phase 5 (2026-12-07): drafts and versions.

- **Model:** `Version` and `VersionKind` as in §5 (migration
  `versions`). `src/lib/versions.ts` saves, lists, finds and discards
  versions. Every save prunes the target's history to the newest 100.
- **Validation:** `fieldsToZod`, `validateBlockData` and
  `validateDocumentData` take `{ draft: true }`, which relaxes
  `required` only. Size limits, URL checks and unknown properties stay
  strict.
- **Pages** (`src/sites/page-save.ts`): `savePageDraft` validates with
  draft rules and stores a `DRAFT` version. `publishPage` is phase 4's
  `savePageContent`, plus the `PUBLISHED` status and a `PUBLISHED`
  version in the same transaction. `savePage` picks one from the
  clicked button's `_intent`. Ctrl/Cmd+S has no submit button, so it
  saves a draft.
- **Collections** (`src/collections/actions.ts`): `saveDocumentDraft`,
  `publishDocument` and `discardDocumentDraft`. Collections get an
  `access.publish` list that falls back to `update`, and publishing
  through the status buttons needs it too.
- **Permissions:** migration `editor_publish` grants `pages:publish` to
  the Editor role, as the seed does now. The role's description says
  so.
- **Edit view:** "Save draft" and "Publish changes" in the header. A
  draft banner has "Discard draft". The Versions tab lists every save,
  and each one opens with `?version=`. The form keeps the last message
  from the action ("Draft saved.", "Published."): `FormState` gained
  `message`, and `ActionForm` sends the clicked button's name and
  value.
- **Preview:** `/sites/<site>/<slug>?draft=1` renders the newest draft
  for anyone with `pages:edit`, from its snapshot
  (`src/sites/preview.ts`), without its hidden blocks and with a
  "Draft preview" notice. Anyone else gets the live page. The editor's
  Preview button links there.
- **`check:content`** reports each page's or document's newest version
  when it's a draft that fails its config with draft rules. CLAUDE.md's
  data migration note now covers `Version.snapshot`.
- **Deviations:**
  - A draft never writes rows, even on a page that was never published.
    The editor and the preview read the draft, so nothing needed them.
  - A block id the page doesn't own (a stale snapshot, or another
    page's id) becomes a new block on publish instead of being refused,
    so an old version can always be restored.
  - Publishing happens only through "Publish changes". The status
    buttons are Unpublish, Archive and "Restore as draft".
  - "Restore" is opening a version: it loads into the form and nothing
    is written until it's saved or published. No separate read-only
    view.
  - There's no ⋯ menu with confirm dialogs. Delete keeps its own
    button, as before.
  - The list views don't show "Draft pending" yet.
- **Tests written first and failing:** `draft-validation.test.ts`,
  `versions.int.test.ts` (5), `page-save.int.test.ts` (drafts and
  publishing, 4), `preview.test.ts` (3), `content-check.int.test.ts`
  (drafts, 2: the bad draft wasn't reported), and the `ActionForm`
  submitter test. `drafts.int.test.ts` (13) and the publish access tests
  in `access.int.test.ts` were written before the code, but couldn't
  be run failing first (the shell was unavailable at the time).
- **E2E:** `pages.spec.ts` saves drafts and publishes through the new
  buttons. A new test drafts a live page's block, checks that the API
  is unchanged and the preview isn't, publishes it, discards a second
  draft, and restores the first version from the Versions tab. The
  collection specs use "Publish changes".

Phase 4 (2026-12-07): the edit view.

- **One form per page.** The page editor (`pages/[id]/page.tsx`) is a
  single form built from `pageFields` (`src/sites/page-fields.ts`):
  Content (title, slug, blocks) and SEO tabs. Its blocks are edited,
  reordered, duplicated, hidden and removed inline with phase 3's
  blocks control. In page mode it keeps each block's row id and a
  hidden flag. The `?add=` block forms and `addBlock` are gone.
- **Saving:** `savePage` reads the form (`parsePageForm`,
  `src/sites/page-form.ts`) and calls `savePageContent`
  (`src/sites/page-save.ts`). Every block is checked against its config
  and the site's blocks first, then in one transaction:
  - the page is updated;
  - references are checked and locked;
  - blocks keep their rows by id, take their position as their order,
    and any left out are deleted.

  An error names the block ("Block 1 (Card Grid): cards.0: …"). A block
  id from another page, or a taken slug, is refused. After a save the
  fields remount, so new blocks pick up their ids.

- **Hidden blocks:** `Block.hidden` (migration `block_hidden`, adds a
  column with a default). `findPublishedPage` leaves hidden blocks out,
  so the API and the CMS's render both drop them.
- **Shared layout** (`components/admin/EditView.tsx`):
  - `EditHeader`: title, status badge, "Modified 2 minutes ago"
    (`src/lib/relative-time.ts`), created date and the actions.
  - `StatusActions`: Publish, Unpublish, Archive and "Restore as draft",
    replacing the "Set STATUS" buttons.
  - `FieldLayout`: fields placed by `groupFields`
    (`src/fields/layout.ts`): tabs from `admin.tab` (Content first), a
    sidebar for `admin.position: "sidebar"`, and `admin.width: "half"`.
  - `components/ui/tabs.tsx`: every panel stays in the form, arrow
    keys move between tabs, and a field the browser finds invalid
    brings its tab forward.

  Collection documents (edit and new) use the same layout.

- **Safety:** `ActionForm`'s `guardUnsaved` makes Ctrl/Cmd+S save and
  asks before leaving with unsaved changes. It compares the form's
  values against the last save, so the client controls' hidden inputs
  count too. The header's Save button targets the form by `id`.
  "Saved." is the confirmation.
- **Deviations:**
  - The guard covers reloads and closing the tab, not in-app link
    clicks: the App Router has no navigation-blocking hook yet.
  - "Create asks only for the title" applies to pages, as before.
    Collections still create with their full form, since required
    fields beyond the title would fail validation. Phase 5's drafts
    relax that.
  - There's no toast component: the inline "Saved." status does that
    job.
  - No visual baseline for the edit view: its "Modified" and "Created"
    texts change with the date.
- **Tests written first and failing:**
  - `page-form.test.ts`, `page-save.int.test.ts` (reorder, hide, edit,
    add and remove keeping rows; nothing written when a block is
    invalid; a block the site doesn't use; another page's block id; a
    taken slug).
  - `site.int.test.ts` (hidden blocks left out).
  - `editor.test.tsx` (page blocks keep ids and hide).
  - `tabs.test.tsx`, `action-form.test.tsx` (Ctrl/Cmd+S, unsaved
    guard), `layout.test.ts`, `relative-time.test.ts`.
- **E2E:** `pages.spec.ts` now adds blocks from the "Add block" menu,
  saves and publishes. A new test reorders, hides and removes blocks
  and checks the public API after each save. `sites.spec.ts` uses the
  new status buttons and the inline blocks. Full chromium run: 55
  passed, 1 skipped.

Phase 3 (2026-12-07): field controls and admin hints.

- **Admin hints:** `BaseField.admin` (`AdminHints`: description,
  placeholder, position, tab, width) in `packages/blocks/src/fields.ts`.
  Phase 3 renders `description` and `placeholder`. Position, tab and
  width wait for phase 4's edit view.
  - `fieldDescription` (`src/fields/editor/labels.ts`) falls back to
    what a `link-url` or `image-url` field allows, so link fields
    explain themselves without every config repeating it.
  - Descriptions were added to the portfolio's anchor, its Projects
    block's projects, and the posts and projects slugs.
- **Controls** (`src/fields/editor/`, client):
  - `FieldEditor.tsx`: array rows and blocks as collapsible panels
    titled by the first text value. Each has move up and down,
    duplicate and remove. "Add block" lists the allowed blocks by name
    and description. A block no longer registered stays, marked
    unknown, so saving reports it.
  - Many-relationships are chips, in order, with an "Add…" select of
    the rest.
  - Uploads show a thumbnail with "Choose" and "Remove". "Choose" opens
    a dialog with search and, for `media:upload`, "Upload new"
    (`uploadFromPicker` in `app/admin/media/actions.ts`, which shares
    the Media page's checks).
  - `SlugInput.tsx`: an empty slug follows the title until edited. A
    saved one is locked behind "Unlock".
  - `EditorField` keeps the typed value and submits hidden inputs in
    the shape `parseFormData` already reads (JSON for array and blocks,
    repeated inputs for many-relationships). So the Server Actions and
    validation are unchanged. A form reset (after "Add block" saves)
    restores the stored value.
- **Options:** `editorOptions` (`src/collections/options.ts`) loads
  relationship choices by target collection and images for fields at
  any depth, including ids nested data already holds. `loadEditor`
  (`src/fields/editor/load.ts`) adds "Upload new" only for
  `media:upload`. The four forms use it: new and edit document, add
  block and site settings.
- **Deviations:**
  - Scalar fields and single relationships stay plain named inputs,
    rendered on the server, so they still work without JavaScript. A
    single relationship is a native select (type-ahead search), not a
    custom combobox.
  - "+" to create a related document in a dialog is not built. It's
    left for later, as it needs a nested form and its own action.
  - Errors keyed by path, shown on the field with a summary, move to
    phase 4. Until there's one form per page, the existing message
    already names the path (`cards.0: must have required property
'title'`).
- **Tests written first and failing:**
  - `fields.test.ts` (the `admin` type).
  - `values.test.ts` (cleaning, row labels, moves).
  - `editor-options.int.test.ts` (nested relationships by collection,
    nested stored images).
  - `editor.test.tsx` (array add, move, duplicate, remove and collapse;
    blocks' allowed list; chips; the image dialog choosing, uploading,
    upload error, no upload without permission; missing ids kept;
    descriptions; form reset).
  - `SlugInput.test.tsx` and `labels.test.ts`.
- **E2E updated:** the media, pages and sites specs pick images through
  the dialog, add Services rows and Card Grid cards through the
  controls. Full chromium run: 54 passed, 1 skipped.

Phase 2 (2026-12-07): shell, dashboard and list views.

- `src/sites/admin-list.ts`:
  - `parseAdminList` and `listHref` handle `?q=&status=&page=`.
  - `listPages` and `listDocuments` (20 per page, newest edit first)
    search the title or slug, ignoring case. A document's title field
    is JSON, so searching it is case-sensitive.
- `components/admin/ListView.tsx` is used by Pages and every
  collection. It has search, a status filter, results count, table and
  pagination, as a plain GET form. Collection lists now show each
  document's title, not its slug.
- **Navigation:**
  - `components/ui/breadcrumbs.tsx` is on every admin page.
  - `components/ui/sidebar-group.tsx` gives collapsible groups (Sites
    or Content, Site, Library, Admin), remembered in `localStorage` via
    `useSyncExternalStore`. The sidebar `<nav>` is labelled "Sidebar".
- **Dashboard:** one card per site section (Pages, then each
  collection), with count, last three edits and "+ Create new" when
  permitted.
- **Deviations:**
  - `SidebarLayout` had no mobile drawer (the plan assumed one), so
    phase 2 adds it.
  - The sidebar doesn't collapse to icons, as there's no icon set yet.
  - Breadcrumbs sit at the top of each page rather than in the top bar.
    That's simpler, since each page knows its own trail.
  - A `scrim` token was added for the drawer's backdrop.
- **Tests written first and failing:**
  - `sites/admin-list.test.ts` (6) and `sites/admin-list.int.test.ts`
    (5) (missing module);
  - `breadcrumbs.test.tsx`, `ListView.test.tsx` and
    `sidebar-group.test.tsx` (6, missing modules).
- **E2E:**
  - New `e2e/admin-shell.spec.ts`: filters in the URL, breadcrumbs, a
    collapsed group staying collapsed, the drawer, dashboard cards.
  - `pages`, `posts` and `sites` specs now search for the row they
    created instead of assuming page 1, and target the sidebar by name.
  - The full chromium suite passed locally: 54, plus 1 skipped.

Phase 1 (2026-12-07): theme tokens and dark mode.

- `globals.css` defines the tokens on `:root`, the dark values on
  `:root.dark`, and the same values under
  `@media (prefers-color-scheme: dark)` for `:root:not(.light)`.
  `@theme inline` maps them to Tailwind colours (`text-fg`, `bg-surface`,
  `border-line`, `bg-accent`, `text-danger`, ...). The page background
  follows them too.
- **Deviation:** the tokens sit on `:root`, not an `.admin` wrapper.
  Headless UI renders menus in a portal outside any wrapper, and the
  root layout already puts the class on `<html>`. Only admin and login
  code uses the tokens, so the preview routes look as before.
- `src/lib/theme.ts` (`parseTheme`, `themeClass`) reads the
  `admin-theme` cookie in the root layout. `setThemeAction`
  (`app/admin/actions.ts`) sets it: httpOnly, one year, no database
  write. The account menu has Light, Dark and System, with a check on
  the current one.
- Every palette class in `components/ui`, `app/admin`, `app/login` and
  `fields` (157 of them) became a token, by a one-off script.
- **Tests written first and failing:**
  - `src/lib/theme.test.ts` (missing module);
  - `src/lib/theme-tokens.test.ts` (listed the 157 palette classes,
    now 0);
  - `e2e/theme.spec.ts` (the choice persists across reloads and pages;
    System follows `prefers-color-scheme`). It was written before the
    menu existed but not run until after.
  - The new visual spec `e2e/visual/dark.spec.ts` has dark login,
    dashboard and new-post baselines.
- **Real check:** light and dark screenshots of the pages list, the
  new-post form and roles, taken against `next start` and the test
  database, and reviewed by eye.

## The core problem

The admin is generated from field configs, which was the right call.
But three gaps make it read as a developer tool:

1. **`array` and `blocks` fields are JSON textareas**
   (`src/fields/FieldInput.tsx`). A site's nav links, a hero's stats
   and a post's blocks are typed as `[{ "label": ... }]`.
2. **A page's blocks can only be added.** The page editor
   (`app/admin/sites/[site]/pages/[id]/page.tsx`) lists them as
   `JSON.stringify` output. There's no way to edit, reorder, hide or
   delete one.
3. **Every save is live.** A published page or document changes on
   the site the moment it's saved. There's no draft of a live page and
   no history to go back to.

Everything else (layout, list views, field descriptions, dark mode) is
polish around those three. The plan fixes them in an order where each
phase leaves the admin working.

## Decisions

- **Drafts: "Save draft" and "Publish changes", freely** (agreed
  2026-12-07). Anyone who can edit saves a draft without touching the
  live content. Anyone who can publish makes it live. A version list
  shows earlier saves and can restore one. This is the Payload model.
- **General-purpose, not tuned to one team.** No marketing-specific
  workflow (approvals, scheduling). The aim is that a non-developer
  can use it.
- **Light and dark**, following the computer's setting, with a toggle
  in the account menu.
- **One editing form per page or document.** A page's blocks are edited
  inline, in collapsible panels, in the same form as its title and SEO,
  like Payload's blocks field. The alternative is a block list with one
  edit page per block (the user's earlier CodeIgniter CMS works that
  way). That one is simpler, but it can't have one draft spanning
  several blocks, and drafts are the point of decision 1.
- **The public API doesn't change.** Live content stays in the
  `Page`/`Block`/`Document` rows the API reads today. Drafts and history
  live in a new `Version` table that only the admin reads (§5).
- **Our own components, Payload's patterns.** Payload is MIT-licensed,
  but as with Catalyst ([ADMIN_THEME_PLAN.md](ADMIN_THEME_PLAN.md)), we
  build our own files and match the layout and behaviour, not the
  source.

## How this relates to what exists

| Stays                                                              | Changes                                                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Field configs drive every form (`defineBlock`, `defineCollection`) | Field configs gain optional `admin` hints (§3)                                      |
| Server-side validation (`fieldsToZod`, `assertValidBlock`, refs)   | Also run on each draft save (`required` relaxed, §5)                                |
| Server Actions with a permission check first                       | Page and document saves become one action each: `saveDraft`, `publish`              |
| `src/components/ui/*` (Catalyst-styled)                            | Colours move to theme tokens (§1); no hard-coded `zinc-*`                           |
| Public API, `check:content`, the frontends                         | `check:content` also checks draft snapshots; data migrations must rewrite them (§5) |
| No-JS forms everywhere                                             | The edit form becomes a client component; other screens stay server-rendered        |

## 1. Theme: tokens, light and dark

Colours become CSS variables in `globals.css`, scoped to the admin
(`.admin` on the admin layout's root), mapped into Tailwind:

```css
.admin {
  --bg: #fafafa;
  --surface: #ffffff;
  --elevation-1: #f4f4f5;
  --elevation-2: #e4e4e7;
  --fg: #18181b;
  --fg-muted: #71717a;
  --line: #e4e4e7;
  --accent: #18181b;
  --accent-fg: #ffffff;
  --success: #16a34a;
  --warning: #ca8a04;
  --danger: #dc2626;
}
.admin.dark {
  /* the dark values */
}
@media (prefers-color-scheme: dark) {
  .admin.system {
    /* the dark values */
  }
}

@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  /* ... */
}
```

- The preference is a cookie (`admin-theme`: `system | light | dark`),
  read by the admin layout, which sets the class. With no cookie it's
  `system`, handled by the media query. That needs no inline script, so
  the CSP stays strict.
- The toggle lives in the account menu. It's a Server Action that sets
  the cookie.
- Components use `bg-surface`, `text-fg`, `border-line` and so on.
  Dark mode then needs no `dark:` variants. A lint check (a test that
  greps `src/components/ui` and `src/app/admin` for `zinc-`) keeps
  hard-coded colours out.
- The frontend previews (`/sites/...`) aren't under `.admin` and are
  unaffected.

## 2. The shell

- **Sidebar:**
  - At the top: the site switcher (as today).
  - Then collapsible groups:
    - **Content**: Pages, then the site's collections.
    - **Media**
    - **Settings**: Site details (`sites:settings`) and Domain
      (`sites:manage`).
    - **Admin**: Users and Roles, as permitted.
  - Each group's open or closed state is kept in `localStorage`.
  - The sidebar collapses to icons. On narrow screens it becomes the
    drawer that `SidebarLayout` already has.
- **Top bar:**
  - Breadcrumbs (`Gerard Yabut / Pages / Home`), built from the route by
    a `Breadcrumbs` component taking `{ label, href }[]` from each page.
  - The account menu, with the theme toggle and sign-out.
- **Dashboard:** one card per collection of the current site (Pages
  first). Each card shows its count, a "Create new" button and the last
  three edited items.

## 3. Field configs: admin hints

Optional and additive, so no stored data changes and no migration is
needed. They're added to `BaseField` in `packages/blocks/src/fields.ts`:

```ts
export interface BaseField {
  name: string;
  label?: string;
  required?: boolean;
  unique?: boolean;
  admin?: {
    /** Help text under the input. */
    description?: string;
    placeholder?: string;
    /** In the right-hand column of the edit view, not the main form. */
    position?: "sidebar";
    /** Which tab of the edit view; default "Content". */
    tab?: string;
    /** Half width puts two fields side by side. */
    width?: "half";
  };
}
```

The existing configs get descriptions where a field isn't
self-explanatory, such as an anchor, an upload, a relationship, or a
`link-url` (in which case the description says what's allowed).

## 4. Field controls

These live in `src/fields/editor/`, as client components that render a
field config with its value:

| Field type                                                | Control                                                                                                                             |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `text`, `textarea`, `number`, `date`, `boolean`, `select` | As today, plus description, placeholder and inline error                                                                            |
| `text` named by `slugField`                               | Filled from the title until edited, then locked with an "Unlock" button                                                             |
| `richText`                                                | A textarea for now (an editor is its own plan; see Open questions)                                                                  |
| `array`                                                   | Rows, each a collapsible panel titled by its first text field. "Add", and per row: move up/down, duplicate, remove                  |
| `blocks`                                                  | Like `array`, with "Add block" listing the allowed blocks by name and description. Each block's fields render inside its panel      |
| `relationship`                                            | A searchable select of the target collection's titles, with "+" to create one in a dialog. `many` gets chips, in order              |
| `upload`                                                  | Thumbnail, "Choose" and "Remove". "Choose" opens a dialog: the media grid with search, plus "Upload new", which uploads and selects |

- **Errors** come back from the server keyed by path (`blocks.2.data.heading`,
  `stats.0.value`). They're shown on the field, and its panel opens. A
  summary at the top links to each error.
- **The form's state** is the typed data (`DataOf`). It's submitted as
  one JSON value to the Server Action, which validates exactly as
  today. The client never decides what's valid.

## 5. Drafts and versions

```prisma
model Version {
  id         String      @id @default(cuid())
  kind       VersionKind // DRAFT | PUBLISHED
  /// The whole edit form: a page's { title, slug, seoTitle, seoDesc,
  /// blocks: [{ component, data, hidden? }] }, or a document's data.
  snapshot   Json

  pageId     String?
  page       Page?       @relation(fields: [pageId], references: [id], onDelete: Cascade)
  documentId String?
  document   Document?   @relation(fields: [documentId], references: [id], onDelete: Cascade)

  authorId   String?
  author     User?       @relation(fields: [authorId], references: [id], onDelete: SetNull)
  createdAt  DateTime    @default(now())

  @@index([pageId, createdAt])
  @@index([documentId, createdAt])
}

enum VersionKind {
  DRAFT
  PUBLISHED
}
```

### Behaviour

- **Save draft** (needs `pages:edit`, or the collection's `update`
  access):
  - The snapshot is validated with `required` relaxed (a draft can be
    unfinished), plus the size limits and URL checks.
  - It's stored as a `DRAFT` version.
  - If the page has never been published, its rows are updated too
    (status stays `DRAFT`). If it's live, the rows aren't touched.
- **Publish changes** (needs `pages:publish`, or the collection's new
  `publish` access, which defaults to its `update` list):
  - Full validation and reference checks, as on today's writes.
  - Then in one transaction: the rows are written (a page's blocks
    replaced in order), the status is set to `PUBLISHED`, and a
    `PUBLISHED` version is stored.
- **Opening the editor:**
  - It loads the newest version if that's a draft newer than the last
    published one.
  - A banner says the live page is unchanged, with "Publish changes"
    and "Discard draft". Discard deletes the newer drafts.
- **Versions tab:**
  - A list of saves showing who, when, and draft or published.
  - Each opens read-only, with "Restore". Restore loads that snapshot
    into the form as unsaved changes, and nothing is written until
    saved.
- **Status menu (⋯):** Unpublish (back to `DRAFT`, rows kept), Archive
  and Delete, each with a confirm dialog.
- **Preview:**
  - The eye button opens `/sites/<site>/<slug>?draft=1`.
  - That route renders the newest draft snapshot, but only for a
    signed-in user who can edit. Anyone else gets the live page.
  - It's not cached.
- **Hidden blocks:** a block panel has a "Hide" toggle (`hidden: true`
  in the snapshot and a new `Block.hidden` column). Hidden blocks stay
  in the editor but are left out of the public API and the renderer.
- **Retention:** the newest 100 versions per page or document are kept.
  Older ones are pruned on save.
- **References:**
  - Delete protection (`findReferrers`) doesn't look inside drafts, so a
    draft can end up naming a deleted project.
  - Publish catches that with its reference check, and the editor
    shows the field error.
- **`check:content`** validates each page's or document's newest draft
  with the draft rules. Its consequence goes into CLAUDE.md: a field
  rename's data migration must also rewrite `Version.snapshot`, at
  least the newest drafts.

## 6. The edit view

One layout, for pages and collection documents alike:

```
Gerard Yabut / Pages / Home                                       [account]
Home
Status: Published · Draft pending | Modified 2 min ago | Created Dec 6
                       [View live] [👁] [Save draft] [Publish changes ▾] [⋯]
─────────────────────────────────────────────────────────────────────────
 Content | SEO | Versions                        │ Sidebar fields
                                                 │ (admin.position)
 [Title]                                         │
 [Slug  🔒 Unlock]                               │
 ▸ Portfolio Hero          ↑ ↓ ⧉ 👁 ✕            │
 ▾ Portfolio Projects                            │
     [Heading] [Description] [Projects ▾ chips]  │
 [+ Add block]                                   │
```

- Pages have the tabs Content (title, slug, blocks), SEO (`seoTitle`,
  `seoDesc`) and Versions. A collection's tabs come from `admin.tab`,
  plus Versions.
- **Shortcuts and safety:**
  - Ctrl/Cmd+S saves a draft.
  - Leaving with unsaved changes asks first (`beforeunload`).
  - After a save, a toast says "Draft saved" or "Published".
- **List views** (pages and every collection) share one table:
  - search on the title, a status filter, sorting by modified date, and
    pagination (the API's `pageSize` rules);
  - "Create new" at the top;
  - a status badge per row, plus "Draft pending" when a newer draft
    exists.
- **Create** asks only for the title (and slug), then opens the full
  edit view. Payload does the same.

## 7. Testing

- **Unit:**
  - tokens (no `zinc-` in admin code);
  - the draft validator (relaxed `required`, everything else strict);
  - snapshot ↔ rows conversion;
  - path-keyed error mapping.
- **Component (`*.test.tsx`):** each field control. That covers array
  add, move and remove, blocks add with the allowed list only, the
  upload picker choosing and removing, slug lock, and an error opening
  its panel.
- **Integration (`*.int.test.ts`):**
  - Save draft on a live page leaves its rows and the API unchanged.
  - Publish writes rows, status and a version, and is refused without
    `:publish`.
  - Discard and restore work.
  - Pruning keeps 100.
  - `check:content` reports a bad draft.
  - A hidden block is absent from the API.
- **Playwright:**
  - an editor edits a live page's block, saves a draft, sees the site
    unchanged, publishes and sees it change;
  - a viewer sees no edit controls;
  - reordering, hiding and deleting a block;
  - the theme toggle persisting.
- **Visual:** every admin baseline changes once (phase 1). Each later
  phase updates only its own screens. A few dark-mode baselines are
  added.

## 8. Phased build order

Each phase is one PR, test-first, and leaves `main` working.

1. **Theme tokens and dark mode.** §1: tokens, the `.admin` scope, the
   cookie and toggle, and every `ui/` component and admin page moved
   off `zinc-*`. No layout change yet. All visual baselines are
   regenerated, plus three dark ones.
2. **Shell, dashboard and list views.** §2 and §6's list views:
   grouped collapsible sidebar, breadcrumbs, account menu, dashboard
   cards, and the shared list table with search, status filter and
   pagination.
3. **Field controls and admin hints.** §3 and §4: the client controls,
   used by the collection document form, the site settings form and
   "add block". No more JSON textareas. Saving still works as today.
4. **The edit view.** §6: one form per page or document, with the
   header bar, tabs and sidebar fields. A page's blocks are edited,
   reordered, hidden (`Block.hidden`, migration) and removed inline.
   Saves still go live, through the existing status actions.
5. **Drafts and versions.** §5: the `Version` model and migration,
   `saveDraft`/`publish` actions, the collection `publish` access, the
   draft banner, Versions tab, restore, discard, preview, pruning,
   `check:content` and the CLAUDE.md note on data migrations.

Phases 1 and 2 are mostly visual, phase 3 removes the JSON boxes, and
phase 4 gives the page editor everything except drafts. If the work
stops after phase 4, the admin is already friendly. Phase 5 makes it
safe to edit live content.

## Open questions

- **A rich text editor** for `richText` fields (Lexical, as Payload
  uses, or TipTap) and how it's stored (JSON vs HTML). It's its own
  plan: it changes stored data and every frontend renders it.
- **Live preview beside the form** (Payload's split view) instead of
  the preview button. That would need the frontend to render a draft
  from posted data. Worth doing after phase 5 if the preview button
  feels slow.
- **Autosave** of drafts every few seconds, as Payload can. That's easy
  on top of phase 5, but it multiplies versions, and retention would
  need to collapse autosaves.
- **Localisation** (Payload's locale switcher) is out of scope. The
  content model has no locales.
