// Password rules and hashing for setting a user's password outside the
// seed (SECURITY_REVIEW #5): `npm run user:set-password` uses these to
// rotate the seeded accounts' shared password. Login itself only compares
// (src/lib/auth.ts), so the hash format here must stay plain bcrypt.

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

export const MIN_PASSWORD_LENGTH = 12;

// Same cost as prisma/seed.ts, so every stored hash verifies equally fast.
const BCRYPT_ROUNDS = 10;

// The seed's documented local-dev fallback; it's in git history and docs.
const SEED_FALLBACK = "changeme123";

/** Returns why `password` isn't acceptable, or null if it is. */
export function checkNewPassword(password: string): string | null {
  if (password === SEED_FALLBACK) {
    return "That is the seed's documented fallback password";
  }
  if (password !== password.trim()) {
    return "Password has leading or trailing whitespace";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return null;
}

/** 24 random characters (18 bytes, base64url): safe to paste anywhere. */
export function generatePassword(): string {
  return randomBytes(18).toString("base64url");
}

/** Checks, then bcrypt-hashes, a new password. Throws if it fails the check. */
export async function hashPassword(password: string): Promise<string> {
  const problem = checkNewPassword(password);
  if (problem) throw new Error(problem);
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}
