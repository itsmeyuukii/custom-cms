// The edit view pages and collection documents share
// (docs/ADMIN_UI_PLAN.md §6): a header bar with the status, when it was
// modified and created, and the actions; then the fields, in tabs, a
// main column and a sidebar, placed by their admin hints.

import type { ContentStatus } from "@prisma/client";
import clsx from "clsx";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { groupFields } from "@/fields/layout";
import type { Field } from "@/fields/types";
import { relativeTime } from "@/lib/relative-time";
import { statusColors, statusLabels } from "./ListView";

const dateFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function EditHeader({
  title,
  status,
  updatedAt,
  createdAt,
  children,
}: {
  title: string;
  status: ContentStatus;
  updatedAt: Date;
  createdAt: Date;
  /** The actions: View live, status changes, Save. */
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold text-fg">{title}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
          <Badge color={statusColors[status]}>{statusLabels[status]}</Badge>
          <span>
            Modified{" "}
            <time dateTime={updatedAt.toISOString()}>
              {relativeTime(updatedAt)}
            </time>
          </span>
          <span>
            Created{" "}
            <time dateTime={createdAt.toISOString()}>
              {dateFormat.format(createdAt)}
            </time>
          </span>
        </p>
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </header>
  );
}

/** What each status button does, from the current status. */
const statusActions: Record<
  ContentStatus,
  { status: ContentStatus; label: string }[]
> = {
  DRAFT: [
    { status: "PUBLISHED", label: "Publish" },
    { status: "ARCHIVED", label: "Archive" },
  ],
  PUBLISHED: [
    { status: "DRAFT", label: "Unpublish" },
    { status: "ARCHIVED", label: "Archive" },
  ],
  ARCHIVED: [
    { status: "DRAFT", label: "Restore as draft" },
    { status: "PUBLISHED", label: "Publish" },
  ],
};

/**
 * The status changes open from `status`, each its own small form (they
 * sit outside the edit form). Unsaved edits aren't saved by them.
 */
export function StatusActions({
  status,
  action,
}: {
  status: ContentStatus;
  action: (status: ContentStatus) => () => Promise<void>;
}) {
  return statusActions[status].map((next) => (
    <form key={next.status} action={action(next.status)}>
      <Button type="submit" variant="secondary">
        {next.label}
      </Button>
    </form>
  ));
}

/** A form's fields, in tabs and a sidebar by their admin hints. */
export function FieldLayout({
  fields,
  render,
}: {
  fields: readonly Field[];
  render: (field: Field) => ReactNode;
}) {
  const { tabs, sidebar } = groupFields(fields);
  const column = (list: readonly Field[]) => (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6">
      {list.map((field) => (
        <div
          key={field.name}
          className={clsx(
            "col-span-2",
            field.admin?.width === "half" && "sm:col-span-1",
          )}
        >
          {render(field)}
        </div>
      ))}
    </div>
  );
  const main =
    tabs.length > 1 ? (
      <Tabs
        label="Sections"
        tabs={tabs.map((tab) => ({
          label: tab.label,
          content: column(tab.fields),
        }))}
      />
    ) : (
      column(tabs[0]?.fields ?? [])
    );

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className={clsx(sidebar.length === 0 && "lg:col-span-2")}>
        {main}
      </div>
      {sidebar.length > 0 && (
        <aside
          aria-label="Details"
          className="lg:border-l lg:border-line lg:pl-6"
        >
          {column(sidebar)}
        </aside>
      )}
    </div>
  );
}
