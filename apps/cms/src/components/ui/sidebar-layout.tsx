import type { ReactNode } from "react";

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
  return (
    <div className="flex min-h-screen bg-elevation-1">
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:block">
        {sidebar}
      </aside>
      <div className="flex flex-1 flex-col">
        {navbar}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
