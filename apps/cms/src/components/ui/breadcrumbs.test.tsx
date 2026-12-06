import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Breadcrumbs } from "./breadcrumbs";

// docs/ADMIN_UI_PLAN.md §2: where you are, each level a link back.
describe("Breadcrumbs", () => {
  it("links each level but the current one", () => {
    render(
      <Breadcrumbs
        items={[
          { label: "Gerard Yabut", href: "/admin/sites/g/pages" },
          { label: "Pages", href: "/admin/sites/g/pages" },
          { label: "Home" },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pages" })).toHaveAttribute(
      "href",
      "/admin/sites/g/pages",
    );
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
    expect(screen.getByText("Home")).toHaveAttribute("aria-current", "page");
  });
});
