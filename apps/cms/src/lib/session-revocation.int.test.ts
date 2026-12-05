// Sign-out revokes the session on the server (PROJECT_PLAN §4): a JWT
// session cookie that comes back after logout must stop working.

import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import { isSessionRevoked, revokeSession } from "./session-revocation";

const sids: string[] = [];
function sid() {
  const value = `test-${randomUUID()}`;
  sids.push(value);
  return value;
}
const inAnHour = () => new Date(Date.now() + 60 * 60 * 1000);

afterAll(async () => {
  await prisma.revokedSession.deleteMany({ where: { sid: { in: sids } } });
});

describe("session revocation", () => {
  it("knows a revoked session, and only that one", async () => {
    const revoked = sid();
    const other = sid();

    await revokeSession(revoked, inAnHour());

    expect(await isSessionRevoked(revoked)).toBe(true);
    expect(await isSessionRevoked(other)).toBe(false);
  });

  it("can revoke the same session twice", async () => {
    const twice = sid();

    await revokeSession(twice, inAnHour());
    await revokeSession(twice, inAnHour());

    expect(await isSessionRevoked(twice)).toBe(true);
  });

  it("drops revocations whose token has expired anyway", async () => {
    const expired = sid();
    await prisma.revokedSession.create({
      data: { sid: expired, expiresAt: new Date(Date.now() - 1000) },
    });

    await revokeSession(sid(), inAnHour());

    expect(await prisma.revokedSession.count({ where: { sid: expired } })).toBe(
      0,
    );
  });
});
