import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { SidebarGroup } from "./sidebar-group";

// docs/ADMIN_UI_PLAN.md §2: collapsible sidebar groups that remember
// whether they're open.

beforeEach(() => localStorage.clear());

describe("SidebarGroup", () => {
  it("starts open and collapses on click, remembering it", () => {
    const { unmount } = render(
      <SidebarGroup title="Content">
        <a href="/pages">Pages</a>
      </SidebarGroup>,
    );
    const toggle = screen.getByRole("button", { name: "Content" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Pages" })).toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Pages" })).toBeNull();
    unmount();

    render(
      <SidebarGroup title="Content">
        <a href="/pages">Pages</a>
      </SidebarGroup>,
    );
    expect(screen.getByRole("button", { name: "Content" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});
