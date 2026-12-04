---
name: build-phase
description: Build the next phase of an agreed docs/<NAME>_PLAN.md design doc in this repo, end to end - failing test first, the code, a check against real data, the plan/PROJECT_PLAN/SECURITY_REVIEW updates, then a PR. Use when the user says "build phase N of X", "do the next phase", "continue the URL safety plan", or names a plan doc and asks to implement it. One phase per run, one PR per phase. Not for writing a plan (that's create-plan) or for small changes with no plan doc behind them.
---

# Build Phase

Every substantial feature here follows one loop: a `*_PLAN.md` PR, then
one PR per phase in that doc's "Phased build order", then the last
phase closes the plan out (see `git log --oneline`: form errors
#55-#59, block validation #50-#54, rate limiting #39-#43). This skill
does one turn of that loop, and only one: stop after the PR opens, the
next phase branches from a `main` that already holds this one.

## Steps

1. **Find the plan and the phase.** If the user named a plan, open
   `docs/<NAME>_PLAN.md`. If not, pick the one whose `**Status:**` line
   says it is in progress (or design-only and next on
   `docs/PROJECT_PLAN.md` §5's roadmap) and confirm it with the user.
   The phase to build is the first one in "Phased build order" that the
   Status line doesn't list as done. Read the whole plan, not just that
   phase: its Decisions and numbered sections are the spec, and earlier
   phases' notes under the Status line record what actually got built.

2. **Start from a clean `main`.** `git status` must be clean (if it
   isn't, ask: never stash or discard someone's work). Then
   `git fetch` and branch from `origin/main`:
   `git switch -c feat/<plan>-phase-<n> origin/main` (`fix/` or `docs/`
   if the phase is purely that). Check the previous phase's PR has
   merged; building on an unmerged phase means a stacked PR the user
   didn't ask for.

3. **Check the plan still fits the code.** Read the files the phase
   touches. If the plan is now wrong (a function it names was renamed,
   an earlier phase changed shape, the phase is clearly two PRs' worth),
   stop and say so with a proposed adjustment. Don't silently build
   something other than what was agreed; an agreed deviation gets
   written into the plan doc in step 8. If the phase uses a Next.js API,
   read its guide in `apps/cms/node_modules/next/dist/docs/` first
   (`apps/cms/AGENTS.md`: this Next version differs from training data).

4. **Write the failing tests first.** Pick the lowest layer that can
   show the behavior (`docs/UNIT_TESTING_PLAN.md` §2):

   | Behavior                                              | Test                                    |
   | ----------------------------------------------------- | --------------------------------------- |
   | Pure logic in `src/lib/`, `src/collections/`          | `*.test.ts` beside it (`npm run test`)  |
   | A component's rendering                               | `*.test.tsx` beside it                  |
   | Correctness that lives in SQL (RBAC, rate limit, ...) | `*.int.test.ts`, real `*_test` database |
   | A page, a form, a full admin flow, headers            | Playwright spec in `apps/cms/e2e/`      |

   Use the tests the plan's phase names. Import `describe`/`it`/`expect`
   from `vitest`. Integration tests create uniquely named rows and
   delete them (helpers in `src/test/`). **Run them and watch them fail
   for the right reason** (the missing behavior, not a typo or import
   error). Note the failure: the PR test plan and the plan doc both
   record that the tests failed first.

5. **Write the code** until those tests pass, following CLAUDE.md:
   - Mutating Server Actions start with `requireRole(...)` /
     permission check _before_ any database write.
   - API routes answer through `apiSuccess`/`apiError`; public reads
     filter to `status: "PUBLISHED"`; list `pageSize` capped at 100.
   - Server Components unless hooks/interactivity are needed; Prisma
     types from `@prisma/client`; no new `any`.
   - Schema change: edit `schema.prisma`, then inside `apps/cms/` run
     `npx prisma migrate dev --name <description>`, commit the
     migration, and apply it to the test database too
     (`DATABASE_URL=<..._test> npx prisma migrate deploy`). New block
     component: component + `registry.tsx` entry + seed `Component`
     row with its JSON Schema (seed uses `upsert`).

6. **Check it against real data** (CLAUDE.md "Verification
   standard"; type-checking alone doesn't count for database or auth
   work). Create temporary, uniquely named rows, exercise the real
   route or action (the dev server on port 4001, a Playwright run, or a
   throwaway `apps/cms/<name>.tmp.ts` run with `npx tsx`), and write
   down what actually came back. For a permission change, try it as a
   role that should be refused, too. Then delete the rows and every
   scratch script; `git status` must show none.

7. **Run the full checks** from the repo root: `npm run format`,
   `npm run format:check`, `npm run lint`, `npm run typecheck`,
   `npm run test`. Also `npm run test:int` (against the `_test`
   database) if the phase touched anything with an `*.int.test.ts`, and
   the e2e specs for any area whose UI changed
   (`npm run e2e -- <spec>` inside `apps/cms/`). Fix failures; don't
   hand them to CI.

8. **Update the docs, in the same PR.** This is part of the phase, not
   a follow-up:
   - **The plan doc:** rewrite the `**Status:**` line (e.g. "phases 1
     and 2 done. Phase 3 (CSP and docs) not started.") and add a short
     paragraph under it, newest first: `Phase <n>:` what was built,
     which files, which tests were written first and failed, and the
     results that matter (counts, the real check from step 6). Record
     any agreed deviation from the plan here.
   - **Last phase only:** Status becomes `**Status: done (<date>). All
<n> phases complete.**`; in `docs/PROJECT_PLAN.md` strike the
     roadmap item in §5 (`~~Name~~ — done, <date> (#first-#last)`) and
     remove any gap it closes from §4.
   - **A SECURITY_REVIEW finding it fixes:** set its row in the summary
     table to `**Fixed** (<date>)`, add a `**Fixed (<date>):**`
     paragraph under the finding (what now prevents it and which test
     proves it), and update the italic "next worth doing" note.
   - **Anything learned the hard way** (a library behaving unlike its
     docs, a test trap): one bullet in `docs/PROJECT_PLAN.md` §7 "Known
     gotchas", in the existing style.

   Use absolute dates (`YYYY-MM-DD`), never "today".

9. **Land it with the `create-pr` skill.** Commit title:
   `feat: <what it does> (<plan short name> phase <n>)`, the same as
   the history (`feat: rate limit login (rate limit phase 2)`). Its
   test plan lists the failing-first tests, the step 6 real check and
   the step 7 commands, each with what actually happened. Report the PR
   URL, then say what the next phase is. Don't start it.

## What this skill does NOT do

- Does not build more than one phase, or merge the PR.
- Does not change the plan's decisions on its own. A wrong plan is
  raised with the user first (step 3).
- Does not skip the failing-first run because the code "obviously"
  works, or skip step 6 because the tests pass.
