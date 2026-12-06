"use client";

import { useSyncExternalStore, type ReactNode } from "react";

// A collapsible sidebar group (docs/ADMIN_UI_PLAN.md §2). Open by
// default; whether it's open is kept per title in localStorage, read as
// an external store so the server render (always open) hydrates cleanly.

const CHANGE = "sidebar-group-change";
const storageKey = (title: string) => `sidebar-group:${title}`;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

export function SidebarGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const stored = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(storageKey(title)),
    () => null,
  );
  const open = stored !== "closed";

  function toggle() {
    localStorage.setItem(storageKey(title), open ? "closed" : "open");
    window.dispatchEvent(new Event(CHANGE));
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex items-center justify-between rounded-lg px-3 py-1 text-xs font-semibold tracking-wide text-fg-muted uppercase hover:text-fg"
      >
        {title}
        <span aria-hidden className={open ? "" : "-rotate-90"}>
          ▾
        </span>
      </button>
      {open && children}
    </div>
  );
}
