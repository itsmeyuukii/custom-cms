import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListView, type ListViewItem } from "./ListView";

// docs/ADMIN_UI_PLAN.md §6: the one list every page and collection uses.

const item = (n: number): ListViewItem => ({
  id: `id-${n}`,
  title: `Item ${n}`,
  href: `/admin/x/id-${n}`,
  slug: `item-${n}`,
  status: "PUBLISHED",
  updatedAt: new Date("2026-12-01T00:00:00Z"),
});

function renderList(page: number, pageCount: number, total = 45) {
  render(
    <ListView
      title="Pages"
      baseHref="/admin/x"
      query={{ q: "ab", status: "DRAFT", page }}
      list={{ items: [item(1), item(2)], total, pageCount }}
      createHref="/admin/x/new"
      createLabel="Create new"
      emptyLabel="No pages yet."
    />,
  );
}

describe("ListView", () => {
  it("shows the rows, the total and a create button", () => {
    renderList(1, 3);
    expect(screen.getByRole("heading", { name: "Pages" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Item 2" })).toHaveAttribute(
      "href",
      "/admin/x/id-2",
    );
    expect(screen.getByRole("link", { name: "Create new" })).toHaveAttribute(
      "href",
      "/admin/x/new",
    );
    expect(screen.getByText("45 results")).toBeInTheDocument();
  });

  it("keeps the search and filter in the form and the page links", () => {
    renderList(2, 3);
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("ab");
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveValue(
      "DRAFT",
    );
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(
      within(pager).getByRole("link", { name: "Previous" }),
    ).toHaveAttribute("href", "/admin/x?q=ab&status=DRAFT");
    expect(within(pager).getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/admin/x?q=ab&status=DRAFT&page=3",
    );
    expect(within(pager).getByText("Page 2 of 3")).toBeInTheDocument();
  });

  it("has no Previous on the first page or Next on the last", () => {
    renderList(1, 1, 2);
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });

  it("says so when nothing matches", () => {
    render(
      <ListView
        title="Pages"
        baseHref="/admin/x"
        query={{ q: "zzz", page: 1 }}
        list={{ items: [], total: 0, pageCount: 1 }}
        emptyLabel="No pages yet."
      />,
    );
    expect(screen.getByText("Nothing matches these filters.")).toBeVisible();
  });
});
