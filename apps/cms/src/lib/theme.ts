// The admin's light/dark preference (docs/ADMIN_UI_PLAN.md §1). Stored in
// a cookie and applied as a class on <html> by the root layout: "dark" or
// "light" force a theme, "system" (the default) leaves it to the
// prefers-color-scheme media query in globals.css. No inline script, so
// the CSP needs no exception.

export const THEME_COOKIE = "admin-theme";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export function parseTheme(value: string | undefined): Theme {
  return THEMES.find((theme) => theme === value) ?? "system";
}

/** The class for <html>: empty for "system". */
export function themeClass(theme: Theme): string {
  return theme === "system" ? "" : theme;
}
