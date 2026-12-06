// docs/ADMIN_UI_PLAN.md §6: an admin list's search, status filter and
// page come from the URL (?q=&status=&page=), so a filtered list can be
// linked to and the back button works.

import { describe, expect, it } from "vitest";
import { ADMIN_PAGE_SIZE, listHref, parseAdminList } from "./admin-list";

describe("parseAdminList", () => {
  it("reads the search, status and page", () => {
    expect(
      parseAdminList({ q: "  home ", status: "PUBLISHED", page: "3" }),
    ).toEqual({ q: "home", status: "PUBLISHED", page: 3 });
  });

  it("defaults to everything, first page", () => {
    expect(parseAdminList({})).toEqual({
      q: "",
      status: undefined,
      page: 1,
    });
  });

  it("ignores values it can't use", () => {
    expect(
      parseAdminList({ q: ["a", "b"], status: "deleted", page: "-2" }),
    ).toEqual({ q: "a", status: undefined, page: 1 });
    expect(parseAdminList({ page: "abc" }).page).toBe(1);
  });

  it("caps the search's length", () => {
    expect(parseAdminList({ q: "x".repeat(500) }).q).toHaveLength(100);
  });
});

describe("listHref", () => {
  it("keeps the filters and drops defaults", () => {
    expect(listHref("/admin/x", { q: "a b", status: "DRAFT", page: 2 })).toBe(
      "/admin/x?q=a+b&status=DRAFT&page=2",
    );
    expect(listHref("/admin/x", { q: "", status: undefined, page: 1 })).toBe(
      "/admin/x",
    );
  });

  it("uses a fixed page size", () => {
    expect(ADMIN_PAGE_SIZE).toBe(20);
  });
});
