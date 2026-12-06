"use client";

import clsx from "clsx";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Link } from "./link";

export function Sidebar({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Sidebar" className="flex flex-col gap-4 p-4">
      {children}
    </nav>
  );
}

export function SidebarSection({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1">{children}</div>;
}

export function SidebarItem({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isActive = pathname === href;

  return (
    <Link
      href={href}
      className={clsx(
        "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        isActive
          ? "bg-elevation-2 text-fg"
          : "text-fg-soft hover:bg-elevation-1 hover:text-fg",
      )}
    >
      {children}
    </Link>
  );
}
