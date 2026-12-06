"use server";

import { cookies } from "next/headers";
import { signOut } from "@/lib/auth";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

/**
 * Saves the light/dark preference (docs/ADMIN_UI_PLAN.md §1). Only a
 * cookie on the caller's own browser, no database write, so it needs no
 * permission; the value is checked against the three themes.
 */
export async function setThemeAction(theme: string) {
  (await cookies()).set(THEME_COOKIE, parseTheme(theme), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
