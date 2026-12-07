// Fails when stored content doesn't match the block and collection
// configs in code (docs/TYPED_CONFIG_PLAN.md §5). Runs in CI and in the
// Vercel build after `prisma migrate deploy`, so a field rename that
// forgot its data migration fails the deploy instead of going live.
// Usage, inside apps/cms/: npm run check:content
//
// Prints ids and messages only, never the stored data itself.

import "dotenv/config";
import { checkStoredContent } from "../src/lib/content-check";
import { prisma } from "../src/lib/prisma";

async function main() {
  const problems = await checkStoredContent();
  if (problems.length === 0) {
    console.log("Stored content matches the block and collection configs.");
    return;
  }

  console.error(
    `${problems.length} stored item(s) don't match the configs in code:`,
  );
  for (const problem of problems) {
    const where =
      problem.kind === "block"
        ? `Block ${problem.id} (page ${problem.pageId}, ${problem.component})`
        : problem.kind === "site"
          ? `Site ${problem.id} (${problem.slug})`
          : problem.kind === "draft"
            ? `Draft version ${problem.id} (${problem.pageId ? `page ${problem.pageId}` : `document ${problem.documentId}`})`
            : `Document ${problem.id} (${problem.collection})`;
    console.error(`- ${where}: ${problem.message}`);
  }
  console.error(
    "Fix the data with a migration in the same PR as the config change " +
      '(CLAUDE.md "Changing a block or collection field").',
  );
  process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
