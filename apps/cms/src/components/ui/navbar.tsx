"use client";

import { logoutAction, setThemeAction } from "@/app/admin/actions";
import type { Theme } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Dropdown, DropdownItem } from "./dropdown";

type NavbarProps = {
  userName?: string | null;
  theme: Theme;
};

function initialsFor(name?: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

const themes: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

const itemClass =
  "flex w-full items-center justify-between px-3 py-1.5 text-left text-sm text-fg-soft data-focus:bg-elevation-1";

export function Navbar({ userName, theme }: NavbarProps) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-end border-b border-line bg-surface px-4">
      <Dropdown button={<Avatar initials={initialsFor(userName)} />}>
        <div className="px-3 pt-1.5 pb-1 text-xs font-medium text-fg-muted">
          Theme
        </div>
        {themes.map(({ value, label }) => (
          <DropdownItem key={value}>
            <button
              type="button"
              // The action sets the cookie and Next re-renders the layout
              // with the new class on <html>.
              onClick={() => setThemeAction(value)}
              aria-label={`${label} theme`}
              className={itemClass}
            >
              {label}
              {theme === value && <span aria-hidden>✓</span>}
            </button>
          </DropdownItem>
        ))}
        <div className="my-1 border-t border-line" />
        <DropdownItem>
          <button
            type="button"
            onClick={() => logoutAction()}
            className={itemClass}
          >
            Sign out
          </button>
        </DropdownItem>
      </Dropdown>
    </div>
  );
}
