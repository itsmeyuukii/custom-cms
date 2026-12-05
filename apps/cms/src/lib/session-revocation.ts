// Server-side sign-out for JWT sessions (PROJECT_PLAN §4). Auth.js
// re-signs and re-sets the session cookie on every request that reads
// the session, so a request in flight during sign-out can put the
// cookie back after sign-out cleared it, and the token itself stays
// valid until it expires. Each session gets a stable `sid` claim at
// sign-in; sign-out records it here, and the jwt callback (auth.ts)
// refuses a revoked sid, which makes Auth.js clear the cookie.

import { prisma } from "./prisma";

/** Revoke `sid` until `expiresAt` (when its token would expire anyway). */
export async function revokeSession(
  sid: string,
  expiresAt: Date,
): Promise<void> {
  await prisma.$transaction([
    prisma.revokedSession.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    }),
    prisma.revokedSession.upsert({
      where: { sid },
      create: { sid, expiresAt },
      update: { expiresAt },
    }),
  ]);
}

export async function isSessionRevoked(sid: string): Promise<boolean> {
  return (await prisma.revokedSession.count({ where: { sid } })) > 0;
}
