import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import {
  MIN_PASSWORD_LENGTH,
  checkNewPassword,
  generatePassword,
  hashPassword,
} from "./passwords";

describe("checkNewPassword", () => {
  it("accepts a long enough password", () => {
    expect(checkNewPassword("a".repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it("rejects one that is too short", () => {
    expect(checkNewPassword("a".repeat(MIN_PASSWORD_LENGTH - 1))).toMatch(
      /at least/,
    );
  });

  it("rejects the documented seed fallback, whatever its length", () => {
    expect(checkNewPassword("changeme123")).toMatch(/seed/);
  });

  it("rejects leading or trailing whitespace (a paste accident)", () => {
    expect(checkNewPassword(" " + "a".repeat(MIN_PASSWORD_LENGTH))).toMatch(
      /whitespace/,
    );
  });
});

describe("generatePassword", () => {
  it("passes its own check", () => {
    expect(checkNewPassword(generatePassword())).toBeNull();
  });

  it("is different every time", () => {
    const seen = new Set(Array.from({ length: 50 }, generatePassword));
    expect(seen.size).toBe(50);
  });

  it("is URL- and shell-safe", () => {
    expect(generatePassword()).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("hashPassword", () => {
  it("produces a bcrypt hash that the login check accepts", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(await bcrypt.compare("correct horse battery", hash)).toBe(true);
    expect(await bcrypt.compare("wrong", hash)).toBe(false);
  });

  it("refuses a password that fails the check", async () => {
    await expect(hashPassword("short")).rejects.toThrow(/at least/);
  });
});
