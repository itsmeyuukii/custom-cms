# Installation Log — how this project was set up

Every command actually run to get this project from an empty folder to a
working app, in order. Use this to reproduce the setup elsewhere, or to
understand why a given package/config exists. See [PROJECT_PLAN.md](PROJECT_PLAN.md)
for what the result is, this file is about _how we got there_.

Prerequisites used: Node.js 24, npm 11, Windows with PowerShell, a Git repo
already created on GitHub to push to.

---

## 1. Git init + link to GitHub

```bash
git init
git remote add origin https://github.com/<you>/<repo>.git
```

## 2. Scaffold the Next.js app

```bash
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbopack --yes
```

What each flag means: TypeScript, Tailwind CSS, ESLint, App Router, code
under `src/`, `@/*` import alias instead of relative paths, npm as the
package manager, Turbopack disabled for the dev/build scripts, `--yes` to
skip the interactive prompts.

> **Gotcha:** `create-next-app` refuses to scaffold directly into a folder
> whose name has capital letters or spaces (npm naming rules), since it
> uses the folder name as the default package name. If your folder name
> isn't a valid npm package name, scaffold into a temp subfolder instead
> (`npx create-next-app@latest custom-cms-tmp ...`), then move everything
> up a level and delete the temp folder. Afterwards fix `"name"` in
> `package.json` to something valid (we used `"custom-cms"`).

## 3. Install Prisma (database ORM)

```bash
npm install prisma @prisma/client --save
```

> **Gotcha:** npm's `latest` tag for `prisma` pointed at an `8.0.0-rc`
> (release candidate), not a stable version. Check `npm view prisma
dist-tags` before trusting `latest` on a fast-moving package. We pinned
> to the last stable release instead:

```bash
npm install prisma@7.10.0 @prisma/client@7.10.0 --save-exact
```

> **Gotcha:** Prisma 7 removed the `url = env("DATABASE_URL")` line from
> `schema.prisma` entirely. It now requires a "driver adapter" and a
> `prisma.config.ts` file. For Postgres:

```bash
npm install @prisma/adapter-pg pg
npm install -D @types/pg
```

`dotenv` is needed so `prisma.config.ts` (which runs outside Next.js, via
the Prisma CLI directly) can read `.env`:

```bash
npm install dotenv
```

(In our case `dotenv` was already pulled in as a transitive dependency of
another package, so this command reported "up to date" — install it
explicitly anyway so it's a direct dependency, not an implicit one.)

## 4. Install NextAuth (authentication)

```bash
npm install next-auth@beta @auth/prisma-adapter bcryptjs
npm install -D @types/bcryptjs
```

`next-auth@beta` because NextAuth v5 (the version compatible with the App
Router and what we used for Credentials-provider login) was still in beta
at time of writing. `@auth/prisma-adapter` lets NextAuth persist
users/sessions through Prisma. `bcryptjs` hashes passwords.

> **Gotcha:** don't run multiple `npm install` commands at the same time
> in the same project. We backgrounded two installs concurrently once and
> they raced writing `package.json`/`package-lock.json`, corrupting the
> in-progress install. Run them one after another.

## 5. Install tsx (run TypeScript scripts directly)

```bash
npm install -D tsx
```

Used to run `prisma/seed.ts` via `npm run db:seed` without a separate
compile step.

## 6. Generate the Prisma client and set up prisma.config.ts

Requires `prisma.config.ts` (see the actual file in this repo) and a
`.env` with a real `DATABASE_URL` to exist first — `prisma generate` reads
the config file, which reads `.env`, even though `generate` itself doesn't
touch the database.

```bash
npx prisma generate
```

## 7. Get a real Postgres database connected

We used a Postgres instance that was already installed locally on the
machine (Windows service `postgresql-x64-16`) but its password wasn't
known. If you're in the same situation: reset the password by briefly
setting `pg_hba.conf` auth to `trust`, restarting the Postgres Windows
service (requires an elevated/Administrator terminal), setting a new
password with `psql`, then restoring the original auth config and
restarting again. If you're starting fresh, it's simpler to just install
Postgres yourself (you'll know the password) or use a free hosted instance
(Neon, Supabase, Railway) and skip all of this.

Once you have a working connection string, put it in `.env`
(`DATABASE_URL="postgresql://user:password@localhost:5432/dbname?schema=public"`)
and generate a random `AUTH_SECRET`:

```powershell
$rng = [System.Security.Cryptography.RNGCryptoServiceProvider]::new()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
```

## 8. Run the migration and seed the database

```bash
npx prisma migrate dev --name init
npm run db:seed
```

The first command creates every table from `prisma/schema.prisma` and
writes the migration SQL to `prisma/migrations/` (committed to git). The
second runs `prisma/seed.ts`, which creates the starter logins (admin, editor,
viewer) and their roles.

## 9. Run it

```bash
npm run dev
```

Then: `/login` to sign in (seeded admin: `admin@example.com` /
`changeme123`), `/admin` for the dashboard.

## 10. Run the tests

Inside `apps/cms/`:

```bash
npm run test         # unit + component tests, no database needed
npm run test:watch   # same, re-running on every save (the test-first loop)
```

The database integration tests (`*.int.test.ts`, see
[UNIT_TESTING_PLAN.md](UNIT_TESTING_PLAN.md) §4) need a separate
database whose name ends in `_test`. They refuse to run against anything
else, including the dev database in `.env`. Create it once (the e2e
suite uses the same one), migrate it, then point `DATABASE_URL` at it
for the run:

```bash
createdb custom_cms_test
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/custom_cms_test" npx prisma migrate deploy
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/custom_cms_test" npm run test:int
```

The tests create their own uniquely named rows and delete them
afterwards, so they don't disturb data the e2e suite relies on.

## 11. Deploy a site's frontend

The CMS holds several sites' content ([MULTI_SITE_PLAN.md](MULTI_SITE_PLAN.md)).
Each site is a `*.site.ts` in `apps/cms/src/sites/` (registered in
`registry.ts`) and, usually, its own frontend app under `apps/`,
deployed as its own Vercel project:

| App                | Local   | Vercel project                   | Domain now → later                             |
| ------------------ | ------- | -------------------------------- | ---------------------------------------------- |
| `apps/cms`         | `:4001` | existing                         | `custom-cms-lyart.vercel.app` → `cms.<domain>` |
| `apps/gerardyabut` | `:4002` | new, root dir `apps/gerardyabut` | `<name>.vercel.app` → `<domain>`               |

For each frontend project:

- **Root Directory:** `apps/<site-name>`.
- **Ignored Build Step:** `npx turbo-ignore`, so a push rebuilds only
  the apps it changed (or whose dependencies it changed).
- **Environment variables:** `CMS_API_URL`, the CMS's canonical domain
  (copy it from the CMS deployment's Domains section, never guess a
  `vercel.app` name, see PROJECT_PLAN.md §7), and `CMS_SITE`, the
  site's slug (e.g. `gerardyabut`). The app reads only
  `${CMS_API_URL}/api/v1/sites/${CMS_SITE}/...` and throws if either is
  missing. Locally, copy `.env.example` to `.env.local`.
- **Deployment Protection:** off for Production, or every visitor gets
  a redirect to Vercel's login (the same gotcha the CMS hit).
- **Custom domain:** add it under the project's Domains settings, then
  set the same address as the site's domain in the CMS admin
  (`/admin/sites/<site>/settings`, admins only), so "View live" links
  point at it.
- **Previews on the site** ([SITE_PREVIEW_PLAN.md](SITE_PREVIEW_PLAN.md)),
  optional. Generate one random secret per site
  (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`)
  and set it twice: as `PREVIEW_SECRET_<SITE>` on the CMS project
  (`PREVIEW_SECRET_GERARDYABUT`, the slug uppercased with dashes as
  underscores) and as `CMS_PREVIEW_SECRET` on the site's project. Set
  both for Production and Preview, and redeploy both. The site also
  needs its domain in the CMS (above): the Preview button links there.
  Without all three, Preview falls back to the CMS's own render of the
  draft.

---

## Full dependency list this produced

**Runtime (`dependencies`):**
`next`, `react`, `react-dom`, `prisma`, `@prisma/client`,
`@prisma/adapter-pg`, `pg`, `dotenv`, `next-auth`, `@auth/prisma-adapter`,
`bcryptjs`

**Dev-only (`devDependencies`):**
`typescript`, `@types/node`, `@types/react`, `@types/react-dom`,
`@types/pg`, `@types/bcryptjs`, `tailwindcss`, `@tailwindcss/postcss`,
`eslint`, `eslint-config-next`, `tsx`

To install everything in one shot instead of following the steps above:

```bash
npm install next react react-dom prisma@7.10.0 @prisma/client@7.10.0 @prisma/adapter-pg pg dotenv next-auth@beta @auth/prisma-adapter bcryptjs
npm install -D typescript @types/node @types/react @types/react-dom @types/pg @types/bcryptjs tailwindcss @tailwindcss/postcss eslint eslint-config-next tsx
```

(Still start from `create-next-app` though, step 2, rather than this list
alone — it also generates `tsconfig.json`, `eslint.config.mjs`, Tailwind's
`postcss.config.mjs`, and the initial `src/app` structure that everything
else builds on.)
