// The edit view pages and collection documents share
// (docs/ADMIN_UI_PLAN.md §6): a header bar with the status, when it was
// modified and created, and the actions; then the fields, in tabs, a
// main column and a sidebar, placed by their admin hints.

import type { ContentStatus } from "@prisma/client";
import clsx from "clsx";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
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

/**
 * What each status button does, from the current status. Publishing is
 * the form's "Publish changes" (docs/ADMIN_UI_PLAN.md §5), not a status.
 */
const statusActions: Record<
  ContentStatus,
  { status: ContentStatus; label: string }[]
> = {
  DRAFT: [{ status: "ARCHIVED", label: "Archive" }],
  PUBLISHED: [
    { status: "DRAFT", label: "Unpublish" },
    { status: "ARCHIVED", label: "Archive" },
  ],
  ARCHIVED: [{ status: "DRAFT", label: "Restore as draft" }],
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
  extraTabs = [],
  tabHeaders = {},
}: {
  fields: readonly Field[];
  render: (field: Field) => ReactNode;
  /** Shown above a tab's fields, by tab label (the SEO tab's preview). */
  tabHeaders?: Readonly<Record<string, ReactNode>>;
  /** Tabs after the fields' own, such as Versions. */
  extraTabs?: { label: string; content: ReactNode }[];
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
    tabs.length + extraTabs.length > 1 ? (
      <Tabs
        label="Sections"
        tabs={[
          ...tabs.map((tab) => ({
            label: tab.label,
            content: (
              <>
                {tabHeaders[tab.label] && (
                  <div className="mb-6">{tabHeaders[tab.label]}</div>
                )}
                {column(tab.fields)}
              </>
            ),
          })),
          ...extraTabs,
        ]}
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

/**
 * Says the form holds a draft or an old version, not what's live
 * (docs/ADMIN_UI_PLAN.md §5), with the way back.
 */
export function VersionBanner({
  kind,
  savedAt,
  authorName,
  discard,
  previewHref,
  backHref,
}: {
  kind: "draft" | "version";
  savedAt: Date;
  authorName: string | null;
  /** Draft only: deletes the drafts since the last publish. */
  discard?: () => Promise<void>;
  /** Draft only: where the draft renders (`?draft=1`), in a new tab. */
  previewHref?: string;
  /** Version only: back to the current draft or live content. */
  backHref?: string;
}) {
  const by = authorName ? ` by ${authorName}` : "";
  return (
    <div
      role="status"
      className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning-soft-fg"
    >
      <p className="min-w-0 flex-1">
        {kind === "draft" ? (
          <>
            <strong>Draft.</strong> Saved {relativeTime(savedAt)}
            {by}. What&apos;s live is unchanged until you publish.
          </>
        ) : (
          <>
            <strong>An earlier version</strong>, saved {relativeTime(savedAt)}
            {by}. Save it as a draft or publish it to restore it.
          </>
        )}
      </p>
      {previewHref && (
        <a
          href={previewHref}
          target="_blank"
          rel="noopener"
          className="font-medium underline"
        >
          Preview draft
        </a>
      )}
      {discard && (
        <form action={discard}>
          <Button type="submit" variant="secondary">
            Discard draft
          </Button>
        </form>
      )}
      {backHref && (
        <Link href={backHref} className="font-medium underline">
          Back to current
        </Link>
      )}
    </div>
  );
}

export type VersionRow = {
  id: string;
  kind: "DRAFT" | "PUBLISHED";
  createdAt: Date;
  authorName: string | null;
};

/** The Versions tab: every save, newest first, each opened to restore. */
export function VersionList({
  versions,
  hrefFor,
}: {
  versions: readonly VersionRow[];
  hrefFor: (id: string) => string;
}) {
  if (versions.length === 0) {
    return <p className="text-sm text-fg-muted">No versions yet.</p>;
  }
  return (
    <ul className="divide-y divide-line rounded-lg ring-1 ring-line">
      {versions.map((version) => (
        <li
          key={version.id}
          className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
        >
          <Badge color={version.kind === "PUBLISHED" ? "green" : "yellow"}>
            {version.kind === "PUBLISHED" ? "Published" : "Draft"}
          </Badge>
          <span className="flex-1 text-fg-soft">
            <time dateTime={version.createdAt.toISOString()}>
              {dateTimeFormat.format(version.createdAt)}
            </time>
            {version.authorName && ` · ${version.authorName}`}
          </span>
          <Link
            href={hrefFor(version.id)}
            aria-label={`Open the version from ${dateTimeFormat.format(version.createdAt)}`}
            className="font-medium text-accent hover:text-accent-hover"
          >
            Open
          </Link>
        </li>
      ))}
    </ul>
  );
}

const dateTimeFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
