// The nav, from the site's settings (docs/BLOCK_LIBRARIES_PLAN.md §2, §6).

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteNav } from "./SiteNav";

describe("SiteNav", () => {
  it("renders the name, the nav links and a contact button", () => {
    render(
      <SiteNav
        settings={{
          name: "Gerard Yabut",
          email: "hi@example.dev",
          navLinks: [{ label: "Work", href: "#work" }],
        }}
      />,
    );
    expect(screen.getByRole("link", { name: "Gerard Yabut." })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute(
      "href",
      "#work",
    );
    expect(screen.getByRole("link", { name: "Hire me" })).toHaveAttribute(
      "href",
      "mailto:hi@example.dev",
    );
  });

  it("leaves out unsafe links and the button when there's no email", () => {
    render(
      <SiteNav
        settings={{
          name: "G",
          navLinks: [{ label: "Bad", href: "javascript:alert(1)" }],
        }}
      />,
    );
    expect(screen.queryByRole("link", { name: "Bad" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Hire me" })).toBeNull();
  });
});
