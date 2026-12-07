# Blog — Design Plan

Goal: posts written in the CMS appear on the portfolio as a blog: a list
at `/blog` and a page per post at `/blog/<slug>`, found by search
engines, previewable as drafts on the real site, and keeping their old
addresses working when a slug changes.

**Status: done (2026-12-07). All 5 phases complete.**

Phase 5 (2026-12-07): redirects for posts.

- `recordDocumentPublish` (`apps/cms/src/sites/redirects.ts`), called by
  `publishDocument` in its transaction: the document's address comes
  from the site's preview map, so a live post published under a new slug
  redirects `/blog/<old>` to `/blog/<new>` (chains collapsed, the post
  winning over a redirect from its new address, as for pages). Projects
  (all at `/`) and collections the site doesn't map get none. The post
  route already asked `getRedirect` (phase 2).
- The editor's search preview takes a document's address from the same
  map (`documentPathPrefix` in `src/sites/preview-link.ts`): posts show
  `/blog/<slug>` instead of SEO phase 4's `/posts/<slug>` guess.
- Tests written first and failing: `redirects.int.test.ts` (2: a post
  renamed twice and published over a redirect; none for a never-live
  post, a project or an unmapped collection), `preview-link.test.ts`
  (2); e2e `redirects.spec.ts` gains a post renamed in the admin (the
  search preview showing `/blog/<slug>`, then the redirect API).
- Checked for real on the test database: after the e2e rename, the
  portfolio answered `/blog/<old slug>` with a 308 to `/blog/<new slug>`,
  which served the post.
- The e2e rename tests were flaky (a second publish sometimes sent the
  old slug); they now reload the editor between publishes
  (PROJECT_PLAN §7).

Phase 4 (2026-12-07): draft preview of posts.

- `previewDocumentResponse` (`apps/cms/src/sites/preview-api.ts`) at
  `GET /api/v1/sites/<site>/preview/<collection>/<slug>`: the same
  bearer secret and `no-store` as the page endpoint, a document in any
  status but archived, as its newest draft, `populate` checked like the
  public endpoint. It finds the document by its slug, else by a newest
  draft renaming it to that slug (the Preview button sends editors to
  the draft's address). Related documents are the published ones, as on
  the public endpoint.
- gerardyabut's preview map gains `posts: /blog/<slug>` (moved here from
  phase 2), so the post editor's Preview button appears once the site
  has a domain and a preview secret. On the site, `getPost(slug,
{ draft })` reads the draft endpoint in Draft Mode, and the post route
  passes `draft` to its metadata (`noindex`).
- Tests written first and failing: `preview-api.int.test.ts` (5: 401s,
  a never-published draft populated, found by new and old slug, 404s
  for archived, missing and another collection, 400 for a bad
  `populate`), the site's `cms.test.ts` (2: draft endpoint with the
  secret, fallback without), `gerardyabut.site.test.ts` (the map).
- Checked for real on the test database: a published post with a draft
  renaming it, and a never-published post. The endpoint answered 401
  without the secret and the draft with it, while the public API still
  404'd the new slug. Through a signed link, `/api/draft` turned on
  Draft Mode and redirected to `/blog/<new slug>`, which showed the
  draft's title and Markdown with `robots: noindex`; the old slug and
  the never-published post showed their drafts too. Posts deleted.

Phase 3 (2026-12-07): sitemap and RSS.

- `blogSitemapEntries` (`src/lib/sitemap.ts`): `/blog` (as new as its
  newest post) and every post, with the pages' rules (no `noindex`, no
  canonical elsewhere). `listAllPosts` pages through the posts 100 at a
  time, sharing `listAll` with `listPages`.
- `/blog/rss.xml` (`src/app/blog/rss.xml/route.ts`, the XML from
  `rssFeed` in `src/lib/rss.ts`): the 20 newest posts (`listPosts`
  gained `pageSize`), everything the CMS wrote escaped. Links use the
  site's domain, else the request's origin, since a feed needs absolute
  links. Hidden posts stay in the feed: `noindex` is about search
  engines. `/blog` links the feed in its metadata.
- Tests written first and failing: `sitemap.test.ts` (3),
  `cms.test.ts` (2: `listAllPosts`, `pageSize`), `rss.test.ts` (3:
  the channel and items, escaping, missing excerpt and date); site e2e
  for the feed.
- Checked for real: with a temporary domain and two temporary posts on
  the test database, `/sitemap.xml` listed `/blog` and the post but not
  the `noindex` one; `/blog/rss.xml` answered `application/rss+xml`
  with `Tom &amp; &quot;Jerry&quot; &lt;b&gt;` escaped; `/blog` carried
  the feed's `<link rel="alternate">`. Posts deleted, domain restored.

Phase 2 (2026-12-07): the blog on the portfolio.

- `apps/gerardyabut`: `listPosts`/`getPost` (`src/lib/cms.ts`), the
  pure helpers in `src/lib/blog.ts` (addresses, `?page=` parsing, UTC
  dates, the `BlogPosting` JSON-LD), `postMetadata` (`src/lib/seo.ts`),
  `PostBody` (`react-markdown`) and `PostCard`, and the routes `/blog`
  and `/blog/[slug]`. A bad `?page=`, a page past the end, an unknown
  category or an unknown post is a 404; the post route asks
  `getRedirect` first.
- Deviation: posts join gerardyabut's site preview map in phase 4, not
  here. Nothing reads the map for posts until then, and adding it now
  would show a Preview button that can't show drafts yet.
- Tests written first and failing: `cms.test.ts` (4: query string,
  category lookup, unknown category, `getPost`), `blog.test.ts` (5),
  `PostBody.test.tsx` (3: Markdown, raw HTML and `javascript:` links
  dropped, external links in a new tab), `seo.test.ts` (3 for
  `postMetadata`); site e2e `blog.spec.ts` (the list, the 404s).
- Checked for real: 12 temporary posts (half in a temporary category)
  on the test database. `/blog` showed the 10 newest published first
  with "Older posts", page 2 the rest, the category's list only its 6;
  a post rendered its heading, bold text, a new-tab external link and
  its `<script>` as plain text, with `og:type` article, the publish
  date and the JSON-LD. Posts deleted afterwards.

Phase 1 (2026-12-07): sorting collection lists.

- `parseSort` (`src/collections/query.ts`) reads `sort`: a top-level
  `date` field, `createdAt` or `updatedAt`, `-` for descending; anything
  else is a 400 `INVALID_SORT`. `ListQuery` gains `sort` (null keeps the
  default order). `listDocuments` orders by it with missing values last,
  ties going to the newest created. The public list endpoint passes it
  through.
- Tests written first and failing: `query.test.ts` (2 new, plus `sort`
  in the existing expectations), `sort.int.test.ts` (3: by date both
  ways with undated last and ties by creation, by a timestamp) and
  `api.int.test.ts` (400 for `sort=title`).
- Checked for real: with three temporary posts on the test database,
  `GET /api/v1/sites/gerardyabut/posts?sort=-publishedAt` listed
  2026-12-01, 2025-01-01, then the undated one; `?sort=title` answered
  `INVALID_SORT`. Posts deleted afterwards.

Follows [SEO_PLAN.md](SEO_PLAN.md), which gave posts their SEO fields
and built the metadata, sitemap and redirect machinery this plan reuses.

## Context: what exists today

- Posts are a collection (`apps/cms/src/collections/posts.ts`): title,
  slug, excerpt, body, publishedAt, category, cover, and the SEO fields.
  The public API lists them (`/api/v1/sites/<site>/posts`, with
  `where[category]=<id>` and `populate=category,cover`) and serves one
  by slug, published only.
- The list is ordered by `updatedAt`, newest first. A blog needs
  newest-_published_ first.
- `body` is a `richText` field, which today is a plain textarea. The
  roadmap's rich text editor is separate; this plan renders what's
  there.
- The portfolio (`apps/gerardyabut`) has no route for posts. Its
  metadata (`src/lib/seo.ts`), sitemap (`src/lib/sitemap.ts`) and
  redirect fallback (`getRedirect`) all handle pages only.
- Site configs map a collection to the path that shows a document
  (`preview`, docs/SITE_PREVIEW_PLAN.md §4). gerardyabut maps only
  projects (to `/`).

## Decisions

1. **The body is Markdown.** Rendered on the site with `react-markdown`
   (raw HTML off, its default URL filter dropping `javascript:` links),
   so editors get headings, links, lists, quotes and code blocks from
   the textarea they have now. A later rich text editor can keep writing
   Markdown or replace the renderer; stored posts stay valid either way.
2. **Addresses:** `/blog` (newest published first, 10 a page,
   `?page=2`), `/blog?category=<slug>` for one category, and
   `/blog/<slug>` for a post. gerardyabut's site config maps `posts` to
   `/blog/<slug>`, so the CMS knows a post's address for previews,
   redirects and the editor's search preview.
3. **Ordering is an API option, not a site-side sort.**
   `?sort=-publishedAt` on collection lists: date fields and
   `createdAt`/`updatedAt` only, `-` for descending, ties broken by
   `createdAt`. Posts without a `publishedAt` sort last.
4. **Reuse, don't fork.** Post metadata goes through `pageMetadata`
   (with `type: article` and the publish date added), the sitemap and
   redirects reuse phase 3 and 5 of the SEO plan, and draft preview
   extends the existing draft endpoint to documents.

## 1. Sorting collection lists

`parseListQuery` gains `sort`: one name, optionally prefixed with `-`.
Allowed: the collection's top-level `date` fields, `createdAt`,
`updatedAt`; anything else is a 400 `INVALID_SORT`. `listDocuments`
orders by `data->>'<field>'` (ISO dates sort as text) `NULLS LAST`, then
`"createdAt" DESC, id DESC`. Default ordering is unchanged.

## 2. The blog on the portfolio

- `src/lib/cms.ts`: `listPosts({ page, category })` (one API page of 10,
  `sort=-publishedAt`, `populate=category,cover`, the category's slug
  looked up to its id first) and `getPost(slug, { draft })`.
- `app/blog/page.tsx`: the list. Each post as a card: cover, title,
  date, category, excerpt. Previous/next links when there's more than
  one page; a page past the end is a 404. A category with no posts
  shows "No posts yet."
- `app/blog/[slug]/page.tsx`: title, date, category (linking to its
  filtered list), cover, then the body through `PostBody`
  (`src/components/PostBody.tsx`, `react-markdown` with the site's
  typography). Unknown slug: redirect if there is one (§5), else 404.
- Styling follows the site's existing theme (`globals.css`); no new
  design system.
- The nav is editors' business: they add a "Blog" link in the site's
  settings like any other nav item.

## 3. Search engines

- Post metadata: `pageMetadata(post, site, "/blog/<slug>")` with the
  post's fallbacks (§1 of the SEO plan: excerpt, cover), plus
  `openGraph.type: "article"` and `publishedTime`. `/blog` gets its own
  title ("Blog") through the site's pattern.
- A JSON-LD `BlogPosting` (headline, description, image, datePublished,
  dateModified, author as the site's name) on each post.
- `sitemap.xml` adds `/blog` and every published post not hidden from
  search engines (`noindex`, or a canonical elsewhere), paging through
  the list like pages.
- `/blog/rss.xml`: an RSS 2.0 feed of the 20 newest posts (title, link,
  description from the excerpt, pubDate), linked from `/blog`'s
  metadata (`alternates.types`).

## 4. Draft preview of posts on the real site

- The draft endpoint gains `GET /api/v1/sites/<site>/preview/<collection>/<slug>`:
  same bearer secret, same `no-store`, a document in any status but
  archived, as its newest draft, with `populate` like the public one.
  Draft slugs are found by the document's current slug and by the
  draft's.
- `getPost(slug, { draft: true })` reads it in Draft Mode.
- With `posts` in gerardyabut's preview map, the post editor's Preview
  button and "Preview draft" link appear by themselves
  (docs/SITE_PREVIEW_PLAN.md phase 3).

## 5. Redirects for posts

`publishDocument` calls the same `recordPublish` logic the page save
does, with paths from the site's map: a live post published under a new
slug redirects `/blog/<old>` to `/blog/<new>`. Documents whose path
doesn't depend on the slug (projects, all at `/`) get none, since the
two paths are equal. The post route's 404 asks `getRedirect` like the
page route. The editor's search preview takes its address from the same
map, so posts preview as `/blog/<slug>` instead of SEO phase 4's
`/posts/<slug>` guess.

## Phased build order

1. **Sorting.** `sort` on collection lists (§1). Tests first:
   `query.test.ts` (parsing, refusals), `find.int.test.ts` (order with
   and without dates, ties).
2. **The blog.** `listPosts`/`getPost`, `/blog` and `/blog/[slug]`,
   `PostBody`, post metadata and JSON-LD, the posts path in the site
   config (§2, §3 metadata). Tests first: the site's `cms.test.ts`
   (query strings, category lookup), `PostBody` component test (Markdown
   rendered, raw HTML and `javascript:` links not), metadata unit tests;
   a site e2e test against the imported content.
3. **Sitemap and RSS.** Posts in the sitemap, `/blog/rss.xml` (§3).
   Tests first: unit tests for the entries and the feed XML (escaping).
4. **Draft preview.** The document draft endpoint and `getPost` in Draft
   Mode (§4). Tests first: `preview-api.int.test.ts` (401 without the
   secret, the newest draft, archived refused).
5. **Redirects for posts.** `publishDocument` records them; the post
   route follows them; the search preview uses the site's path (§5).
   Tests first: `redirects.int.test.ts` (post renamed; project not), the
   site's route fallback in e2e.

## Open questions

- Reading time, tags, related posts and comments: not needed to start.
- Code highlighting in Markdown code blocks (`rehype-highlight` or
  Shiki): left until there are posts with code in them.
- Whether `/blog` should show a featured post first, like the home
  page's featured projects.
