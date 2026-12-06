"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

// The admin's frame (docs/ADMIN_UI_PLAN.md §2): a sidebar beside the
// page on wide screens, a drawer behind a menu button on narrow ones.

type SidebarLayoutProps = {
  navbar: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
};

export function SidebarLayout({
  navbar,
  sidebar,
  children,
}: SidebarLayoutProps) {
  const pathname = usePathname();
  // The drawer is open on the page it was opened on, so following a link
  // in it closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);

  return (
    <div className="flex min-h-screen bg-elevation-1">
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:block">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-scrim"
          />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto border-r border-line bg-surface shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center border-b border-line bg-surface">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
            className="ml-3 rounded-lg px-2 py-1 text-lg text-fg-soft hover:bg-elevation-1 lg:hidden"
          >
            ☰
          </button>
          <div className="flex-1">{navbar}</div>
        </div>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
