# Terminal Blocks — Design Plan

Goal: a third block library, `@custom-cms/blocks-terminal`, for a
portfolio page in the look of a developer's operating system: boot
lines, monospace key/value panels, numbered sections. The idea comes
from AidanCreates' "StackbitOS" Framer template. The markup, styles and
copy here are our own, not a copy of that page.

**Status: done (2026-12-07). Its one phase is complete.** Builds on
[BLOCK_LIBRARIES_PLAN.md](BLOCK_LIBRARIES_PLAN.md) (done): the toolkit
(`defineBlock`, `defineLibrary`, field types, the renderer) and the way a
site mixes libraries.

Phase 1 (2026-12-07): the whole library.

- `packages/blocks-terminal`: ten blocks (`configs.ts`, one component
  each), `Section.tsx` (the `.terminal` scope and the "NN / Heading"
  heading), `safe.ts`, `project.ts` (`TerminalTargets`) and
  `theme.css`. The theme also resets headings to the monospace font,
  since the gerardyabut site gives h1-h3 its display font.
- Wired into the CMS (`configs.ts`, `registry.tsx`, the gerardyabut
  site's allowed blocks) and `apps/gerardyabut` (registry, theme
  import, JetBrains Mono as `--font-terminal-mono`). Projects got the
  optional `caseStudyUrl`.
- **Deviation:** arrays have no item limit, since the field types have
  no `maxItems`.
- **Tests written first and failing:** the package's `configs.test.ts`
  and the `Boot`, `Nav`, `Profile`, `Sections` and `Work` component
  tests (18 in all), and the CMS's `configs.test.ts` (the new keys).
  `e2e/terminal-blocks.spec.ts` adds a Profile and a Stats grid,
  publishes, and checks the API and the render.
- **Real check:** a temporary published page with all ten blocks and a
  project, seeded in the test database and rendered by
  `apps/gerardyabut` against the local CMS. Both schemes, the resolved
  project with its three links, and the boot lines with reduced motion
  showed as designed. The page and project were then deleted.

## The core constraint

A site mixes libraries on one page, and each library brings a theme.
The gerardyabut theme (`theme.css`) sets global tokens on `:root`
(`--background`, `--ember`, ...). If a second library did the same, the
two would overwrite each other on any page using both.

So this library's styles are **scoped**: every block renders inside an
element with the `terminal` class, and `theme.css` defines its tokens and
utilities on `.terminal` only. Its blocks look the same on any page, next
to any other library's blocks, and the rest of the site is untouched.

## Decisions

- **A new library, not more gerardyabut blocks.** The look is different
  enough (monospace, terminal chrome, a light paper option) that mixing
  its sections into the "Charcoal & Ember" library would blur both.
  Keys are prefixed `terminal-`, as `BLOCK_LIBRARIES_PLAN.md` §1 asks.
- **Scoped theme** (above). Two colour schemes, `dark` (default) and
  `paper`, picked per block with a `scheme` select, so a page can
  alternate bands.
- **Projects come from the `projects` collection**, as the gerardyabut
  Projects block does (`BLOCK_LIBRARIES_PLAN.md` §4). The archive card
  needs a case study link, so the collection gets an optional
  `caseStudyUrl` field (no data migration: new and optional).
- **Open source stats and repos are typed in**, not fetched from GitHub.
  The CMS renders without calling out to anyone, there's no token or
  rate limit to manage, and private repos can't leak. Live counts are
  an open question.
- **No client JavaScript.** The boot intro types its lines with CSS
  animations (staggered `animation-delay`), and `prefers-reduced-motion`
  shows them at once. Every block is a Server Component.

## How this relates to what already exists

- Same package shape as `packages/blocks-gerardyabut`: `src/index.ts`
  (configs, no React), `src/components.ts` (`defineLibrary`),
  `src/theme.css`, colocated `*.test.tsx`, its own Vitest config.
- The CMS adds the library to `src/components/blocks/configs.ts` and
  `registry.tsx`. The gerardyabut site allows its keys
  (`gerardyabut.site.ts`), so pages there can use them.
- `apps/gerardyabut` adds it to its registry (`src/lib/blocks.tsx`),
  imports `@custom-cms/blocks-terminal/theme.css`, and loads a monospace
  font (`JetBrains_Mono` from `next/font`, as `--font-terminal-mono`).
- Links and images are checked as everywhere (`format: "link-url"`,
  uploads, `safeHref`/`safeImage` again at render), per SECURITY_REVIEW
  #8 and #9.
- No schema change. No change to the API or validation.

## 1. The blocks

Every block has the shared fields `anchor` (as in gerardyabut, for
`#links`) and `scheme` (`dark` | `paper`, default `dark`). Sections
with a heading render it as `NN / Heading`, where `NN` is an optional
`index` text field ("01"), so the numbering is the editor's to choose.

| Key                   | Name            | Fields (beyond anchor and scheme)                                                                                                                          |
| --------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `terminal-boot`       | Boot intro      | `lines` (array of `text`, required), `prompt` (text, e.g. "~/portfolio $")                                                                                 |
| `terminal-nav`        | Section index   | `items` (array: `label` required, `href` link-url required), numbered automatically                                                                        |
| `terminal-profile`    | Profile         | `name` (required), `role`, `summary` (textarea), `photo` (upload), `meta` (array: `key`, `value` required), `primaryLabel`/`Href`, `secondaryLabel`/`Href` |
| `terminal-bio`        | Biography       | `index`, `heading` (required), `paragraphs` (array of textarea), `signature`                                                                               |
| `terminal-principles` | Principles      | `index`, `heading` (required), `items` (array: `title` required, `description`), numbered automatically                                                    |
| `terminal-stats`      | Stats grid      | `index`, `heading`, `stats` (array: `value` required, `label` required, `note`)                                                                            |
| `terminal-timeline`   | Experience      | `index`, `heading` (required), `entries` (array: `period` required, `role` required, `company`, `description`, `tags` array)                               |
| `terminal-projects`   | Project archive | `index`, `heading` (required), `description`, `projects` (relationship to `projects`, many)                                                                |
| `terminal-opensource` | Open source     | `index`, `heading` (required), `stats` (array: `value`, `label`), `repos` (array: `name` required, `description`, `language`, `stars`, `href` link-url)    |
| `terminal-contact`    | Contact         | `index`, `heading` (required), `intro` (textarea), `rows` (array: `label` required, `value` required, `href` link-url)                                     |

Rendering notes:

- **Project archive card:** the row number (its position, `01`), the
  project's `year`, title, description, tags, and up to three links:
  "Case study" (`caseStudyUrl`), "Live" (`demoUrl`), "GitHub"
  (`repoUrl`), each only when set and safe. A relationship to a deleted
  or unpublished project resolves to nothing and is skipped.
- **Section index:** a sticky bar of `01 About`, `02 Work`, ... links,
  wrapping on small screens.
- **Contact rows:** `label` on the left, `value` on the right, the whole
  row a link when `href` is set (`mailto:` is allowed by `link-url`).
- Headings: one `h1` per page is the profile's `name`. Every other
  block's heading is an `h2`, its items `h3`.

## 2. Theme

`theme.css`, imported by the frontend only (the CMS's admin must not
load it, as with gerardyabut's):

```css
.terminal {
  --t-bg: oklch(0.16 0.01 150);
  --t-fg: oklch(0.93 0.02 150);
  --t-muted: oklch(0.68 0.02 150);
  --t-line: oklch(0.3 0.02 150);
  --t-accent: oklch(0.82 0.17 145); /* phosphor green */
  font-family: var(--font-terminal-mono), ui-monospace, monospace;
  background: var(--t-bg);
  color: var(--t-fg);
}
.terminal[data-scheme="paper"] {
  --t-bg: oklch(0.97 0.01 90);
  --t-fg: oklch(0.22 0.01 90);
  --t-muted: oklch(0.45 0.01 90);
  --t-line: oklch(0.85 0.01 90);
  --t-accent: oklch(0.5 0.15 150);
}
```

Plus a few `.terminal`-scoped utility classes (`.t-panel`, `.t-key`,
`.t-cursor`, the boot keyframes). Tailwind utilities still do layout;
colours come from the variables through arbitrary values
(`text-[var(--t-accent)]`), so the library adds nothing to Tailwind's
global theme.

## 3. Projects collection

`apps/cms/src/collections/projects.ts` gains:

```ts
{ name: "caseStudyUrl", type: "text", label: "Case study link", format: "link-url" },
```

The library's own `TerminalTargets = { projects: TerminalProject }`
types what the block receives (the same document, its fields
optional where the collection's are).

## 4. Testing

- **Unit (package):** each config's keys are prefixed and its fields
  validate (a `configs.test.ts` like gerardyabut's). Each component
  renders its data, leaves out unsafe links and images, and renders
  nothing broken for empty arrays (`*.test.tsx`).
- **Unit (CMS):** the CMS registers the new keys (`configs.test.ts`).
- **Integration:** none new. The Project archive's relationship is
  resolved by the same generic code as gerardyabut's Projects block,
  which `resolve.int.test.ts` already covers (published only, same
  site, images resolved).
- **E2E:** an editor adds a Profile and a Stats grid block to a page,
  publishes, and the API and the CMS render show them.

## 5. Phased build order

1. **The whole library in one PR.** The package, its theme and Vitest
   setup, all ten blocks, `caseStudyUrl` on projects, wiring into the
   CMS and `apps/gerardyabut`, and the e2e test. It's one additive
   package plus one optional field, with no schema change, so splitting
   it would only add PRs.

## Open questions

- **Live GitHub numbers** for the open source block (stars, repos) via
  the GitHub API at render time, cached. Needs a decision on tokens and
  what happens when the API is down.
- **A whole-page "OS" layout** (window chrome around the page, a dock)
  would be a site layout, not a block. It's a frontend change for a site
  that wants it.
