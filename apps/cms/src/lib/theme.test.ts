// docs/ADMIN_UI_PLAN.md §1: the admin's light/dark preference, kept in a
// cookie and applied as a class on <html> (no inline script, so the CSP
// stays strict).

import { describe, expect, it } from "vitest";
import { parseTheme, themeClass } from "./theme";

describe("parseTheme", () => {
  it("accepts the three preferences", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBe("system");
  });

  it("falls back to system for anything else", () => {
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme("")).toBe("system");
    expect(parseTheme("purple")).toBe("system");
  });
});

describe("themeClass", () => {
  it("forces light or dark, and leaves system to the media query", () => {
    expect(themeClass("light")).toBe("light");
    expect(themeClass("dark")).toBe("dark");
    expect(themeClass("system")).toBe("");
  });
});
