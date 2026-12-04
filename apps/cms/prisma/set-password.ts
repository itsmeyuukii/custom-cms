// Sets one user's password (SECURITY_REVIEW #5): the app has no
// password-change screen, and the seed never updates an existing user.
// See docs/SEEDING.md "Changing a password" for running it against
// production. Usage, inside apps/cms/:
//
//   npm run user:set-password -- admin@example.com
//
// Generates a strong password and prints it once. To choose one instead,
// set NEW_PASSWORD for that single command (it must pass the same check).

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  checkNewPassword,
  generatePassword,
  hashPassword,
} from "../src/lib/passwords";

/** host/database only, never the credentials in the URL. */
function describeTarget(url: string | undefined): string {
  if (!url) return "(DATABASE_URL is not set)";
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return "(DATABASE_URL is not a valid URL)";
  }
}

async function main() {
  // Exact match, the same lookup login does (src/lib/auth.ts).
  const email = process.argv[2]?.trim();
  if (!email) {
    console.error("Usage: npm run user:set-password -- <email>");
    process.exit(1);
  }

  const chosen = process.env.NEW_PASSWORD;
  if (chosen !== undefined) {
    const problem = checkNewPassword(chosen);
    if (problem) {
      console.error(`NEW_PASSWORD rejected: ${problem}.`);
      process.exit(1);
    }
  }
  const password = chosen ?? generatePassword();

  console.log(`Database: ${describeTarget(process.env.DATABASE_URL)}`);

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  const prisma = new PrismaClient({ adapter });
  try {
    const passwordHash = await hashPassword(password);
    const { count } = await prisma.user.updateMany({
      where: { email },
      data: { passwordHash },
    });
    if (count === 0) {
      console.error(`No user with email ${email}. Nothing changed.`);
      process.exitCode = 1;
      return;
    }

    console.log(`Password updated for ${email}.`);
    if (chosen === undefined) {
      console.log(`New password (shown once, store it now): ${password}`);
    }
    console.log(
      "Sessions already signed in stay valid until they expire (JWT). " +
        "To end them all, rotate AUTH_SECRET.",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
